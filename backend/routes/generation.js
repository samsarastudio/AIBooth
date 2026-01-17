const express = require('express');
const router = express.Router();
const comfyCloud = require('../services/comfyCloud');
const workflowService = require('../services/workflowService');
const database = require('../models/database');
const path = require('path');
const fs = require('fs');

// Store active jobs
const activeJobs = new Map();
// Track recent submissions to prevent duplicates (within 2 seconds)
const recentSubmissions = new Map();

// Generate image
router.post('/generate', async (req, res) => {
  try {
    const { image, outfitId, backgroundId } = req.body;
    
    // Prevent duplicate submissions (same image within 2 seconds)
    const submissionKey = `${image.substring(0, 100)}_${outfitId}_${backgroundId}`;
    const lastSubmission = recentSubmissions.get(submissionKey);
    if (lastSubmission && Date.now() - lastSubmission < 2000) {
      console.log('Duplicate submission detected, returning existing job:', lastSubmission.jobId);
      return res.json({
        success: true,
        jobId: lastSubmission.jobId,
        message: 'Generation already started',
      });
    }

    if (!image) {
      return res.status(400).json({ error: 'Image is required' });
    }

    // Check if Comfy Cloud API key is configured
    if (!comfyCloud.getApiKey()) {
      console.error('Comfy Cloud API key is not configured');
      return res.status(500).json({ 
        success: false,
        error: 'Comfy Cloud API key is not configured. Please set COMFY_CLOUD_API_KEY in the admin panel.' 
      });
    }

    // Ensure uploads directory exists
    const uploadsDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    // Handle image - could be base64, file path, or URL
    let imagePath;
    if (image.startsWith('data:image')) {
      // Base64 image
      try {
        const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        const filename = `user_photo_${Date.now()}.jpg`;
        imagePath = path.join(uploadsDir, filename);
        fs.writeFileSync(imagePath, buffer);
        console.log('Saved base64 image to:', imagePath);
      } catch (error) {
        console.error('Error saving base64 image:', error);
        return res.status(400).json({ error: 'Failed to process base64 image: ' + error.message });
      }
    } else if (image.startsWith('/api/camera/image/') || image.startsWith('/api/upload/image/')) {
      // Relative path from camera or upload endpoint
      const filename = image.split('/').pop();
      imagePath = path.join(uploadsDir, filename);
    } else if (fs.existsSync(image)) {
      imagePath = image;
    } else {
      return res.status(400).json({ error: 'Invalid image format. Expected base64 data URL, file path, or API endpoint URL.' });
    }

    if (!fs.existsSync(imagePath)) {
      console.error('Image file not found:', imagePath);
      return res.status(404).json({ error: 'Image file not found: ' + imagePath });
    }

    // Upload image to Comfy Cloud
    console.log('Uploading image to Comfy Cloud...');
    let uploadResult;
    try {
      uploadResult = await comfyCloud.uploadImage(imagePath, 'input');
      console.log('Upload result:', uploadResult);
    } catch (error) {
      console.error('Comfy Cloud upload error:', error);
      return res.status(500).json({ 
        success: false,
        error: 'Failed to upload image to Comfy Cloud: ' + (error.message || 'Unknown error') 
      });
    }
    
    const uploadedFilename = uploadResult.name || uploadResult.filename || path.basename(imagePath);

    // Get selected outfit (or default) for node 12 and prompt_template
    let selectedOutfit = null;
    let outfitImageFilename = null;
    let themePromptTemplate = null;
    
    try {
      if (outfitId) {
        // Get the selected outfit by ID
        selectedOutfit = await database.getOutfitById(outfitId);
        console.log(`Using selected outfit ID ${outfitId}:`, selectedOutfit?.name || 'not found');
      }
      
      // Fallback to first outfit if no selection or not found
      if (!selectedOutfit) {
        const allOutfits = await database.getAllOutfits();
        selectedOutfit = allOutfits && allOutfits.length > 0 ? allOutfits[0] : null;
        console.log('Using default outfit (first in list):', selectedOutfit?.name || 'none');
      }
      
      // Extract prompt_template from selected outfit if available
      if (selectedOutfit) {
        console.log(`Selected outfit details:`, {
          id: selectedOutfit.id,
          name: selectedOutfit.name,
          hasPromptTemplate: !!selectedOutfit.prompt_template,
          promptTemplateLength: selectedOutfit.prompt_template?.length || 0,
          hasImageUrl: !!selectedOutfit.image_url
        });
        
        if (selectedOutfit.prompt_template && selectedOutfit.prompt_template.trim()) {
          themePromptTemplate = selectedOutfit.prompt_template.trim();
          console.log(`✅ Using theme prompt_template (${themePromptTemplate.length} characters)`);
          console.log(`Theme prompt preview:`, themePromptTemplate.substring(0, 150) + '...');
        } else {
          console.log('⚠️  No prompt_template found in selected theme (empty or null), will use config.json prompt');
        }
      } else {
        console.log('⚠️  No outfit selected, will use config.json prompt');
      }
      
      // Get outfit image for node 12
      if (selectedOutfit && selectedOutfit.image_url) {
        // Extract filename from image_url (format: /api/upload/image/filename.jpg)
        let outfitImagePath;
        if (selectedOutfit.image_url.startsWith('/api/upload/image/')) {
          const filename = selectedOutfit.image_url.split('/').pop();
          outfitImagePath = path.join(__dirname, '../uploads/styles', filename);
        } else if (selectedOutfit.image_url.startsWith('/')) {
          outfitImagePath = path.join(__dirname, '..', selectedOutfit.image_url);
        } else {
          outfitImagePath = path.join(__dirname, '../uploads/styles', path.basename(selectedOutfit.image_url));
        }
        
        if (fs.existsSync(outfitImagePath)) {
          console.log('Uploading outfit image to Comfy Cloud:', outfitImagePath);
          const outfitUploadResult = await comfyCloud.uploadImage(outfitImagePath, 'input');
          outfitImageFilename = outfitUploadResult.name || outfitUploadResult.filename || path.basename(outfitImagePath);
          console.log('Outfit image uploaded:', outfitImageFilename);
        } else {
          console.warn('Outfit image not found at:', outfitImagePath);
        }
      } else {
        console.log('No outfit image found, will use user image for node 12');
      }
    } catch (error) {
      console.error('Error getting default outfit:', error);
      // Continue without outfit image, will use user image as fallback
    }

    // Build workflow - ensure theme prompt is used if theme is selected
    console.log('Building workflow...');
    if (outfitId && !themePromptTemplate) {
      console.warn(`⚠️  WARNING: Theme ID ${outfitId} was selected but has no prompt_template. Using config.json prompt as fallback.`);
    } else if (outfitId && themePromptTemplate) {
      console.log(`✅ Theme ${outfitId} selected with prompt_template (${themePromptTemplate.length} chars) - will be used for generation`);
    } else if (!outfitId) {
      console.log('ℹ️  No theme selected, using config.json prompt');
    }
    
    let workflow;
    try {
      workflow = await workflowService.buildWorkflow(
        uploadedFilename,
        outfitImageFilename || uploadedFilename, // Use outfit image for node 12, or fallback to user image
        themePromptTemplate // Pass theme prompt_template if available (will be used with priority)
      );
      console.log('Workflow built successfully');
    } catch (error) {
      console.error('Workflow build error:', error);
      return res.status(500).json({ 
        success: false,
        error: 'Failed to build workflow: ' + (error.message || 'Unknown error') 
      });
    }

    // Submit workflow
    console.log('Submitting workflow to Comfy Cloud...');
    console.log('Workflow keys:', Object.keys(workflow));
    let submitResult;
    try {
      submitResult = await comfyCloud.submitWorkflow(workflow);
      console.log('Submit result:', submitResult);
    } catch (error) {
      console.error('Workflow submission error:', error);
      console.error('Error response:', error.response?.data);
      console.error('Error status:', error.response?.status);
      return res.status(500).json({ 
        success: false,
        error: 'Failed to submit workflow to Comfy Cloud: ' + (error.message || 'Unknown error'),
        details: error.response?.data || undefined
      });
    }
    
    const promptId = submitResult.prompt_id;

    if (!promptId) {
      throw new Error('No prompt_id returned from Comfy Cloud');
    }

    // Store job info
    activeJobs.set(promptId, {
      promptId,
      status: 'processing',
      startTime: Date.now(),
      imagePath,
      progress: 0,
    });

    // Track this submission to prevent duplicates
    recentSubmissions.set(submissionKey, {
      jobId: promptId,
      timestamp: Date.now(),
    });
    
    // Clean up old submission tracking (older than 10 seconds)
    setTimeout(() => {
      recentSubmissions.delete(submissionKey);
    }, 10000);

    // Start polling for completion (async, don't wait)
    pollJobStatus(promptId).catch(err => {
      console.error('Job polling error:', err);
      const job = activeJobs.get(promptId);
      if (job) {
        job.status = 'failed';
        job.error = err.message;
      }
    });

    res.json({
      success: true,
      jobId: promptId,
      message: 'Generation started',
    });
  } catch (error) {
    console.error('Generation error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to start generation',
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    });
  }
});

// Get job status
router.get('/status/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = activeJobs.get(jobId);

    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    if (job.status === 'completed' && job.resultImage) {
      return res.json({
        status: 'completed',
        resultImage: job.resultImage,
        progress: 100,
      });
    }

    if (job.status === 'failed') {
      return res.json({
        status: 'failed',
        error: job.error,
      });
    }

    // Return current job status with detailed information
    const jobStatus = {
      status: job.status || 'processing',
      progress: job.progress || 0,
      message: job.message || 'Processing...',
    };
    
    // Add detailed status information
    if (job.status === 'processing') {
      if (job.progress < 20) {
        jobStatus.details = 'Uploading images to Comfy Cloud...';
      } else if (job.progress < 50) {
        jobStatus.details = 'Workflow is running...';
      } else if (job.progress < 80) {
        jobStatus.details = 'AI is generating your image...';
      } else {
        jobStatus.details = 'Finalizing and downloading result...';
      }
    }
    
    res.json(jobStatus);
  } catch (error) {
    console.error('Status error:', error);
    res.status(500).json({ error: 'Failed to get job status' });
  }
});

// Poll job status using WebSocket for real-time updates
async function pollJobStatus(promptId) {
  const job = activeJobs.get(promptId);
  if (!job) return;

  try {
    // Use WebSocket for real-time updates (per Comfy Cloud API docs)
    const ws = await comfyCloud.createWebSocketConnection(promptId);
    const outputs = {};
    let completed = false;

    const timeout = setTimeout(() => {
      if (!completed) {
        console.log(`[${promptId}] ⏰ Timeout after 5 minutes, closing WebSocket and starting fallback`);
        clearTimeout(binaryOnlyTimeout);
        ws.close();
        // Don't mark as failed immediately - try fallback polling first
        setTimeout(() => {
          if (!completed) {
            fallbackPolling(promptId);
          }
        }, 1000);
      }
    }, 300000);

    // Track when we last received a JSON message (not binary)
    let lastJsonMessageTime = Date.now();
    let binaryMessageCount = 0;
    let jsonMessageCount = 0;
    
    // After 30 seconds of only binary messages (no JSON completion messages), check if job is complete
    const binaryOnlyTimeout = setTimeout(async () => {
      if (!completed && binaryMessageCount > 10 && jsonMessageCount === 0) {
        console.log(`[${promptId}] ⏰ Only binary messages received for 30s (${binaryMessageCount} binary, ${jsonMessageCount} JSON), checking job status...`);
        try {
          const queueStatus = await comfyCloud.getQueueStatus();
          const isInQueue = queueStatus.queue_running?.some(j => j && (j[1] === promptId || j[2]?.prompt_id === promptId)) ||
                           queueStatus.queue_pending?.some(j => j && (j[1] === promptId || j[2]?.prompt_id === promptId));
          
          console.log(`[${promptId}] Queue check: isInQueue=${isInQueue}`);
          console.log(`[${promptId}] Queue structure:`, JSON.stringify(queueStatus).substring(0, 400));
          
          if (!isInQueue) {
            console.log(`[${promptId}] ✅ Job not in queue, assuming completed. Starting fallback polling...`);
            completed = true; // Prevent duplicate polling
            if (ws.readyState === 1) { // OPEN
              ws.close();
            }
            // Start fallback polling immediately
            setTimeout(() => fallbackPolling(promptId), 1000);
          } else {
            console.log(`[${promptId}] ⏳ Job still in queue, will check periodically...`);
            // Start recursive queue checking until job is done
            let queueCheckCount = 0;
            const maxQueueChecks = 60; // Max 5 minutes (60 * 5 seconds)
            
            const checkQueueRecursively = async () => {
              if (completed || queueCheckCount >= maxQueueChecks) {
                if (queueCheckCount >= maxQueueChecks) {
                  console.log(`[${promptId}] ⏰ Reached max queue checks (${maxQueueChecks}), starting fallback polling...`);
                  completed = true;
                  if (ws.readyState === 1) {
                    ws.close();
                  }
                  setTimeout(() => fallbackPolling(promptId), 1000);
                }
                return;
              }
              
              queueCheckCount++;
              try {
                const queueStatusCheck = await comfyCloud.getQueueStatus();
                const isInQueueCheck = queueStatusCheck.queue_running?.some(j => j && (j[1] === promptId || j[2]?.prompt_id === promptId)) ||
                                     queueStatusCheck.queue_pending?.some(j => j && (j[1] === promptId || j[2]?.prompt_id === promptId));
                
                if (queueCheckCount % 6 === 0) { // Log every 30 seconds (6 * 5s)
                  console.log(`[${promptId}] Queue check #${queueCheckCount}: isInQueue=${isInQueueCheck}`);
                }
                
                if (!isInQueueCheck) {
                  console.log(`[${promptId}] ✅ Job no longer in queue (check #${queueCheckCount}), starting fallback polling...`);
                  completed = true;
                  if (ws.readyState === 1) {
                    ws.close();
                  }
                  setTimeout(() => fallbackPolling(promptId), 1000);
                } else {
                  // Continue checking in 5 seconds
                  setTimeout(checkQueueRecursively, 5000);
                }
              } catch (err2) {
                console.error(`[${promptId}] Error in queue check #${queueCheckCount}:`, err2);
                // Continue checking on error (might be temporary)
                if (!completed && queueCheckCount < maxQueueChecks) {
                  setTimeout(checkQueueRecursively, 5000);
                } else {
                  // Too many errors or max checks reached, start fallback
                  console.log(`[${promptId}] 🔄 Starting fallback polling due to errors or max checks...`);
                  completed = true;
                  if (ws.readyState === 1) {
                    ws.close();
                  }
                  setTimeout(() => fallbackPolling(promptId), 1000);
                }
              }
            };
            
            // Start recursive checking after 5 seconds
            setTimeout(checkQueueRecursively, 5000);
          }
        } catch (err) {
          console.error(`[${promptId}] ❌ Error checking queue:`, err);
          console.error(`[${promptId}] Error details:`, err.message, err.stack?.substring(0, 200));
          // If queue check fails, start fallback polling anyway
          if (!completed) {
            console.log(`[${promptId}] 🔄 Starting fallback polling due to queue check error...`);
            completed = true;
            if (ws.readyState === 1) { // OPEN
              ws.close();
            }
            setTimeout(() => fallbackPolling(promptId), 1000);
          }
        }
      }
    }, 30000);

    ws.on('message', async (data) => {
      try {
        // Handle binary messages (preview images)
        if (Buffer.isBuffer(data) || data instanceof ArrayBuffer) {
          // Binary preview image - can be used for progress display
          binaryMessageCount++;
          
          // Try to parse binary messages for metadata (PREVIEW_IMAGE_WITH_METADATA type 4)
          // Format per API docs: [4 bytes type][4 bytes metadata_len][N bytes metadata JSON][image_data]
          if (data.length > 8) {
            const buffer = Buffer.from(data);
            const messageType = buffer.readUInt32BE(0);
            
            if (messageType === 4) { // PREVIEW_IMAGE_WITH_METADATA
              const metadataLen = buffer.readUInt32BE(4);
              if (metadataLen > 0 && metadataLen < 10000) { // Sanity check
                try {
                  const metadataJson = buffer.toString('utf8', 8, 8 + metadataLen);
                  const metadata = JSON.parse(metadataJson);
                  console.log(`[${promptId}] 📦 Binary metadata:`, JSON.stringify(metadata).substring(0, 200));
                  
                  // Check if this metadata contains output info
                  if (metadata.node_id === '30' && metadata.prompt_id === promptId) {
                    console.log(`[${promptId}] ✅ SaveImage node (30) metadata found in binary message!`);
                  }
                } catch (parseError) {
                  // Not valid JSON metadata, just a preview image
                }
              }
            }
          }
          
          if (binaryMessageCount % 10 === 0) {
            console.log(`[${promptId}] 📸 Received ${binaryMessageCount} binary preview messages`);
          }
          return;
        }

        const message = JSON.parse(data.toString());
        const msgType = message.type;
        const msgData = message.data || {};
        
        // Track JSON messages
        jsonMessageCount++;
        lastJsonMessageTime = Date.now();

        // Log all messages for debugging
        console.log(`[${promptId}] 📨 Message type: ${msgType} (JSON message #${jsonMessageCount})`);
        console.log(`[${promptId}] 📨 Message data:`, JSON.stringify(msgData).substring(0, 500));

        // Filter to our job - per API docs, some messages might not have prompt_id
        // Only filter if prompt_id exists AND doesn't match
        // Important: execution_success and executed messages might not have prompt_id in data
        if (msgData.prompt_id && msgData.prompt_id !== promptId) {
          console.log(`[${promptId}] ⏭️  Skipping message for different prompt_id: ${msgData.prompt_id}`);
          return;
        }
        
        // For execution_success and executed messages, check the message level prompt_id too
        if (message.prompt_id && message.prompt_id !== promptId) {
          console.log(`[${promptId}] ⏭️  Skipping message for different prompt_id (message level): ${message.prompt_id}`);
          return;
        }
        
        // If no prompt_id at all, assume it's for our job (some messages don't include it)
        if (!msgData.prompt_id && !message.prompt_id) {
          console.log(`[${promptId}] ℹ️  Message has no prompt_id, processing for our job`);
        }

        if (msgType === 'executing') {
          const node = msgData.node;
          if (node) {
            console.log(`[${promptId}] Executing node: ${node}`);
            job.message = `Processing node ${node}...`;
          } else {
            console.log(`[${promptId}] Execution complete`);
            job.message = 'Finalizing...';
          }
          activeJobs.set(promptId, job);
        } else if (msgType === 'progress') {
          const value = msgData.value || 0;
          const max = msgData.max || 100;
          const progressPercent = Math.floor((value / max) * 100);
          job.progress = Math.min(progressPercent, 95);
          job.message = `Processing... ${progressPercent}%`;
          activeJobs.set(promptId, job);
        } else if (msgType === 'executed' && msgData.output) {
          // Node completed with outputs (per Comfy Cloud API docs)
          // Format: { node: "30", output: { images: [{ filename: "...", ... }] } }
          outputs[msgData.node] = msgData.output;
          console.log(`[${promptId}] Node ${msgData.node} executed with outputs:`, Object.keys(msgData.output));
          console.log(`[${promptId}] Full output:`, JSON.stringify(msgData.output).substring(0, 500));
          
          // If this is the SaveImage node (30), we can download immediately
          if (msgData.node === '30' && msgData.output.images && msgData.output.images.length > 0) {
            console.log(`[${promptId}] ✅ SaveImage node (30) completed, downloading output...`);
            clearTimeout(timeout);
            clearTimeout(binaryOnlyTimeout);
            completed = true;
            ws.close();
            try {
              await downloadAndStoreResult(promptId, outputs);
            } catch (downloadError) {
              console.error(`[${promptId}] Download error, trying fallback polling:`, downloadError);
              // If download fails, try fallback polling to get outputs
              setTimeout(() => fallbackPolling(promptId), 2000);
            }
            return;
          }
        } else if (msgType === 'execution_success') {
          console.log(`[${promptId}] ✅ Job completed successfully!`);
          clearTimeout(timeout);
          clearTimeout(binaryOnlyTimeout);
          completed = true;
          ws.close();
          
          // Extract output images from all collected outputs
          try {
            await downloadAndStoreResult(promptId, outputs);
          } catch (downloadError) {
            console.error(`[${promptId}] Download error after execution_success, trying fallback:`, downloadError);
            // If download fails, try fallback polling
            setTimeout(() => fallbackPolling(promptId), 2000);
          }
        } else if (msgType === 'execution_error') {
          const errorMsg = msgData.exception_message || msgData.error || 'Unknown error';
          const nodeType = msgData.node_type || msgData.node || 'Unknown';
          const nodeId = msgData.node_id || 'Unknown';
          console.error(`[${promptId}] Execution error in node ${nodeId} (${nodeType}): ${errorMsg}`);
          console.error(`[${promptId}] Full error data:`, JSON.stringify(msgData));
          clearTimeout(timeout);
          completed = true;
          ws.close();
          
          job.status = 'failed';
          job.error = `Node ${nodeId} (${nodeType}): ${errorMsg}`;
          activeJobs.set(promptId, job);
        } else if (msgType === 'execution_cached') {
          console.log(`[${promptId}] Node ${msgData.node} was cached`);
        } else if (msgType === 'execution_start') {
          console.log(`[${promptId}] Execution started`);
        } else {
          // Log unknown message types for debugging
          console.log(`[${promptId}] Unknown message type: ${msgType}`, JSON.stringify(msgData).substring(0, 300));
        }
      } catch (error) {
        console.error(`[${promptId}] WebSocket message processing error:`, error);
        console.error(`[${promptId}] Raw message:`, data.toString().substring(0, 500));
      }
    });

    ws.on('error', (error) => {
      console.error(`[${promptId}] ❌ WebSocket error:`, error);
      clearTimeout(timeout);
      clearTimeout(binaryOnlyTimeout);
      if (!completed) {
        console.log(`[${promptId}] 🔄 Falling back to HTTP polling due to WebSocket error`);
        // Fallback to polling if WebSocket fails
        fallbackPolling(promptId);
      }
    });

    ws.on('close', (code, reason) => {
      console.log(`[${promptId}] 🔌 WebSocket closed (code: ${code}, reason: ${reason || 'none'})`);
      clearTimeout(binaryOnlyTimeout);
      if (!completed) {
        console.log(`[${promptId}] ⚠️  WebSocket closed before completion, starting fallback polling`);
        // If WebSocket closes unexpectedly, start fallback polling
        setTimeout(() => {
          if (!completed) {
            fallbackPolling(promptId);
          }
        }, 2000);
      }
    });
    
    // Add a ping to keep connection alive and verify it's working
    const WebSocket = require('ws');
    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        console.log(`[${promptId}] 💓 WebSocket connection is alive`);
      } else {
        console.log(`[${promptId}] ⚠️  WebSocket state: ${ws.readyState} (0=CONNECTING, 1=OPEN, 2=CLOSING, 3=CLOSED)`);
        clearInterval(pingInterval);
      }
    }, 10000); // Every 10 seconds
    
    // Clear ping interval when done
    const originalClose = ws.close;
    ws.close = function(...args) {
      clearInterval(pingInterval);
      return originalClose.apply(this, args);
    };

  } catch (error) {
    console.error(`[${promptId}] ❌ WebSocket connection error:`, error);
    console.error(`[${promptId}] 🔄 Falling back to HTTP polling`);
    // Fallback to HTTP polling if WebSocket fails
    fallbackPolling(promptId);
  }
}

// Fallback polling method using HTTP
async function fallbackPolling(promptId) {
  const job = activeJobs.get(promptId);
  if (!job) {
    console.log(`[${promptId}] Fallback polling: Job not found`);
    return;
  }

  // Check if already completed
  if (job.status === 'completed' && job.resultImage) {
    console.log(`[${promptId}] Job already completed, skipping fallback polling`);
    return;
  }

  console.log(`[${promptId}] 🔄 Starting fallback HTTP polling...`);
  let pollCount = 0;
  const maxPolls = 100; // Max 5 minutes (100 * 3 seconds)
  let isPolling = true;

  const checkStatus = async () => {
    if (!isPolling) {
      console.log(`[${promptId}] Polling stopped`);
      return;
    }
    
    try {
      pollCount++;
      console.log(`[${promptId}] 🔄 Fallback poll #${pollCount}`);
      
      // Check our local job status first
      const localJob = activeJobs.get(promptId);
      if (localJob && localJob.status === 'completed' && localJob.resultImage) {
        console.log(`[${promptId}] Job already completed locally`);
        return;
      }

      // Try to get job status which might include outputs
      console.log(`[${promptId}] 📡 Querying job status endpoint...`);
      const jobStatus = await comfyCloud.getJobStatus(promptId);
      
      // Check if job status includes outputs (per Comfy Cloud API docs)
      // Outputs format: { "node_id": { "images": [{ "filename": "...", "subfolder": "", "type": "output" }] } }
      if (jobStatus) {
        console.log(`[${promptId}] 📊 Job status response:`, JSON.stringify(jobStatus).substring(0, 800));
        
        // Check if job is completed
        if (jobStatus.status === 'success' || jobStatus.status === 'completed') {
          console.log(`[${promptId}] ✅ Job status shows completed (${jobStatus.status}), getting full job details...`);
          
          // Get full job details which includes outputs (per API docs: /api/jobs/{job_id})
          try {
            const jobDetails = await comfyCloud.getJobDetails(promptId);
            if (jobDetails) {
              console.log(`[${promptId}] 📦 Full job details:`, JSON.stringify(jobDetails).substring(0, 1000));
              
              // Check for outputs in various possible locations
              let foundOutputs = null;
              if (jobDetails.outputs) {
                foundOutputs = jobDetails.outputs;
                console.log(`[${promptId}] ✅ Found outputs in jobDetails.outputs`);
              } else if (jobDetails.data && jobDetails.data.outputs) {
                foundOutputs = jobDetails.data.outputs;
                console.log(`[${promptId}] ✅ Found outputs in jobDetails.data.outputs`);
              } else if (jobDetails.preview_output) {
                // Some APIs return preview_output as a single file
                console.log(`[${promptId}] ℹ️  Found preview_output:`, jobDetails.preview_output);
                // Try to use preview_output as a filename
                if (typeof jobDetails.preview_output === 'string') {
                  foundOutputs = { '30': { images: [{ filename: jobDetails.preview_output, subfolder: '', type: 'output' }] } };
                }
              }
              
              if (foundOutputs) {
                console.log(`[${promptId}] ✅ Found outputs!`, JSON.stringify(foundOutputs).substring(0, 500));
                try {
                  isPolling = false; // Stop polling
                  await downloadAndStoreResult(promptId, foundOutputs);
                  console.log(`[${promptId}] ✅ Download completed, stopping polling`);
                  return;
                } catch (downloadError) {
                  console.error(`[${promptId}] ❌ Error downloading from job details outputs:`, downloadError);
                  console.error(`[${promptId}] Download error details:`, downloadError.message, downloadError.stack?.substring(0, 300));
                  // Continue to try other methods
                }
              } else {
                console.log(`[${promptId}] ⚠️  No outputs found in job details response`);
              }
            } else {
              console.log(`[${promptId}] ⚠️  Job details returned null or undefined`);
            }
          } catch (detailsError) {
            console.error(`[${promptId}] ❌ Error getting job details:`, detailsError.message);
            console.error(`[${promptId}] Error stack:`, detailsError.stack?.substring(0, 300));
          }
        }
        
        // Check for outputs in status response (legacy format)
        let foundOutputs = null;
        if (jobStatus.outputs) {
          foundOutputs = jobStatus.outputs;
        } else if (jobStatus.data && jobStatus.data.outputs) {
          foundOutputs = jobStatus.data.outputs;
        } else if (Array.isArray(jobStatus) && jobStatus[0] && jobStatus[0].outputs) {
          foundOutputs = jobStatus[0].outputs;
        }
        
        if (foundOutputs) {
          console.log(`[${promptId}] ✅ Found outputs in job status!`, JSON.stringify(foundOutputs).substring(0, 300));
          try {
            isPolling = false; // Stop polling
            await downloadAndStoreResult(promptId, foundOutputs);
            console.log(`[${promptId}] ✅ Download completed, stopping polling`);
            return;
          } catch (downloadError) {
            console.error(`[${promptId}] ❌ Error downloading from job status outputs:`, downloadError);
            // Continue polling to try other methods
          }
        }
      }
      
      // Try to get outputs from queue or status endpoint
      // Since Comfy Cloud might not return outputs in status, we'll try to query the queue
      console.log(`[${promptId}] 📡 Querying queue status...`);
      const queueStatus = await comfyCloud.getQueueStatus();
      console.log(`[${promptId}] 📊 Queue status:`, JSON.stringify(queueStatus).substring(0, 500));
      
      // Check if job is still in queue (means it's processing or pending)
      const isInQueue = queueStatus.queue_running?.some(j => j && (j[1] === promptId || j[2]?.prompt_id === promptId)) ||
                       queueStatus.queue_pending?.some(j => j && (j[1] === promptId || j[2]?.prompt_id === promptId));
      
      if (!isInQueue && pollCount >= 3) {
        // Job is not in queue anymore, it should be completed
        // Try to download from SaveImage node output
        console.log(`[${promptId}] ✅ Job not in queue (poll #${pollCount}), attempting to download output...`);
        
        // Get the most recent output files from Comfy Cloud
        // ComfyUI saves files with timestamp-based names
        // Try to get the latest output file
        const timestamp = Date.now();
        const timestampPrefix = Math.floor(timestamp / 1000);
        
        // Try multiple filename patterns based on ComfyUI naming conventions
        const possibleFilenames = [];
        
        // Generate possible filenames based on current time and prompt ID
        for (let i = 0; i < 10; i++) {
          const timeOffset = timestampPrefix - i;
          possibleFilenames.push(`ComfyUI_${timeOffset.toString().padStart(10, '0')}.png`);
          possibleFilenames.push(`ComfyUI_${timeOffset.toString().padStart(10, '0')}.jpg`);
        }
        
        // Also try with prompt ID
        possibleFilenames.push(`ComfyUI_${promptId.substring(0, 8)}.png`);
        possibleFilenames.push(`ComfyUI_${promptId.substring(0, 8)}.jpg`);
        
        console.log(`[${promptId}] Trying ${possibleFilenames.length} possible filenames...`);
        
        for (const filename of possibleFilenames) {
          try {
            console.log(`[${promptId}] 🔍 Trying to download: ${filename}`);
            const imageData = await comfyCloud.downloadOutput(filename, '', 'output');
            if (imageData && imageData.length > 0) {
              // Save locally
              const resultFilename = `result_${promptId}_${Date.now()}.jpg`;
              const resultPath = path.join(__dirname, '../uploads', resultFilename);
              fs.writeFileSync(resultPath, imageData);
              
              // Update job
              localJob.status = 'completed';
              localJob.resultImage = `/api/camera/image/${resultFilename}`;
              localJob.progress = 100;
              activeJobs.set(promptId, localJob);
              
              console.log(`[${promptId}] ✅ Successfully downloaded and stored: ${resultFilename}`);
              isPolling = false; // Stop polling
              return;
            }
          } catch (err) {
            // Expected to fail for most filenames, only log if it's an unexpected error
            if (!err.message.includes('404') && !err.message.includes('Not Found')) {
              console.log(`[${promptId}] ⚠️  Error downloading ${filename}:`, err.message);
            }
          }
        }
        
        // If we can't find the file after trying many patterns, wait a bit more and try again
        if (pollCount < 15) {
          console.log(`[${promptId}] ⏳ Output file not found yet, will retry (poll #${pollCount})`);
          setTimeout(checkStatus, 3000);
          return;
        }
        
        // After many attempts, mark as failed
        console.log(`[${promptId}] ❌ Could not find output file after ${pollCount} attempts`);
        localJob.status = 'failed';
        localJob.error = 'Output file not found after completion. Check Comfy Cloud dashboard for the generated image.';
        activeJobs.set(promptId, localJob);
        return;
      }

      // Update progress
      localJob.progress = Math.min(localJob.progress + 5, 95);
      localJob.message = 'Processing...';
      activeJobs.set(promptId, localJob);

      // Continue polling if not completed and not exceeded max
      if (isPolling && pollCount < maxPolls && (!localJob || localJob.status === 'processing')) {
        setTimeout(checkStatus, 3000);
      } else if (pollCount >= maxPolls) {
        console.log(`[${promptId}] ⏰ Reached max polls (${maxPolls}), stopping`);
        isPolling = false;
      }
    } catch (error) {
      console.error(`[${promptId}] ❌ Status check error:`, error);
      console.error(`[${promptId}] Error stack:`, error.stack?.substring(0, 300));
      const localJob = activeJobs.get(promptId);
      if (isPolling && localJob && pollCount < maxPolls) {
        // Continue polling on error
        localJob.progress = Math.min(localJob.progress + 2, 95);
        activeJobs.set(promptId, localJob);
        setTimeout(checkStatus, 3000);
      }
    }
  };

  // Start polling immediately
  console.log(`[${promptId}] 🚀 Starting initial status check...`);
  checkStatus();

  // Timeout after 5 minutes
  setTimeout(() => {
    const currentJob = activeJobs.get(promptId);
    if (currentJob && currentJob.status === 'processing') {
      currentJob.status = 'failed';
      currentJob.error = 'Timeout';
      activeJobs.set(promptId, currentJob);
    }
  }, 300000);
}

// Download and store result
// cloudJob can be either:
// 1. WebSocket outputs object: { "node_id": { "images": [...] } }
// 2. Status response with outputs
async function downloadAndStoreResult(promptId, cloudJob) {
  try {
    const job = activeJobs.get(promptId);
    if (!job) return;

    // Extract output images from WebSocket outputs structure
    // Format: { "node_id": { "images": [{ "filename": "...", "subfolder": "", "type": "output" }] } }
    let outputFiles = [];
    
    if (cloudJob && typeof cloudJob === 'object') {
      // Check if it's WebSocket outputs format (per Comfy Cloud API docs)
      for (const nodeId of Object.keys(cloudJob)) {
        const nodeOutput = cloudJob[nodeId];
        if (nodeOutput && nodeOutput.images && Array.isArray(nodeOutput.images)) {
          outputFiles.push(...nodeOutput.images);
        }
        // Also check for video/audio outputs
        if (nodeOutput && nodeOutput.video && Array.isArray(nodeOutput.video)) {
          outputFiles.push(...nodeOutput.video);
        }
      }
      
      // If no outputs found, try legacy format
      if (outputFiles.length === 0 && cloudJob.outputs) {
        if (Array.isArray(cloudJob.outputs.images)) {
          outputFiles = cloudJob.outputs.images;
        } else if (cloudJob.outputs.output) {
          outputFiles = [{ filename: cloudJob.outputs.output }];
        }
      }
    }

    if (outputFiles.length === 0) {
      console.log('No output files found in response, job might still be processing');
      // Don't mark as failed - might still be processing
      job.message = 'Waiting for output...';
      activeJobs.set(promptId, job);
      return;
    }

    // Download the first image output
    const outputFile = outputFiles[0];
    const filename = outputFile.filename || (typeof outputFile === 'string' ? outputFile : null);
    const subfolder = outputFile.subfolder || '';
    const type = outputFile.type || 'output';
    
    if (!filename) {
      throw new Error('Output filename not found in output file info');
    }

    console.log(`[${promptId}] 📥 Downloading result image:`, filename, 'subfolder:', subfolder, 'type:', type);
    console.log(`[${promptId}] Output file info:`, JSON.stringify(outputFile));
    
    // Update job status to show downloading
    job.message = 'Downloading generated image...';
    job.progress = 95;
    activeJobs.set(promptId, job);
    
    const imageData = await comfyCloud.downloadOutput(filename, subfolder, type);
    
    if (!imageData || imageData.length === 0) {
      throw new Error('Downloaded image data is empty');
    }
    
    console.log(`[${promptId}] ✅ Downloaded ${imageData.length} bytes of image data`);

    // Update job status to show saving
    job.message = 'Saving result image...';
    job.progress = 98;
    activeJobs.set(promptId, job);

    // Save locally
    const resultFilename = `result_${promptId}_${Date.now()}.jpg`;
    const resultPath = path.join(__dirname, '../uploads', resultFilename);
    fs.writeFileSync(resultPath, imageData);

    // Verify file was saved
    if (!fs.existsSync(resultPath)) {
      throw new Error('Failed to save result image file');
    }
    
    const fileStats = fs.statSync(resultPath);
    console.log(`[${promptId}] File saved: ${resultFilename} (${fileStats.size} bytes)`);

    // Update job
    job.status = 'completed';
    job.resultImage = `/api/camera/image/${resultFilename}`;
    job.progress = 100;
    job.message = 'Image downloaded successfully';
    activeJobs.set(promptId, job);

    console.log(`[${promptId}] ✅ Result downloaded and stored: ${resultFilename}`);
    console.log(`[${promptId}] ✅ Job marked as completed with resultImage: ${job.resultImage}`);
  } catch (error) {
    console.error('Download result error:', error);
    const job = activeJobs.get(promptId);
    if (job) {
      // Don't mark as failed if it's just a path issue - might still be processing
      if (error.message.includes('Output') || error.message.includes('filename')) {
        job.message = 'Waiting for output...';
        // Continue polling
        setTimeout(() => fallbackPolling(promptId), 5000);
      } else {
        job.status = 'failed';
        job.error = error.message;
        activeJobs.set(promptId, job);
      }
    }
  }
}

module.exports = router;
