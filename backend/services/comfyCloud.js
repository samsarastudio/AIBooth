const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

// Helper function to sanitize API key for HTTP headers
function sanitizeApiKey(key) {
  if (!key) return '';
  // Remove quotes if present (from .env file), trim whitespace, and remove invalid header characters
  let sanitized = String(key)
    .replace(/^["']|["']$/g, '') // Remove surrounding quotes
    .trim() // Remove leading/trailing whitespace
    .replace(/[\r\n\t]/g, ''); // Remove newlines, carriage returns, tabs
  
  // Remove any other control characters that aren't valid in HTTP headers
  sanitized = sanitized.replace(/[\x00-\x1F\x7F]/g, '');
  
  return sanitized;
}

// Simple helper to read config from JSON file (always fresh, no caching)
function getConfig() {
  const configPath = path.join(__dirname, '../../config.json');
  if (fs.existsSync(configPath)) {
    try {
      const configContent = fs.readFileSync(configPath, 'utf8');
      return JSON.parse(configContent);
    } catch (error) {
      console.warn('Failed to read config.json:', error.message);
    }
  }
  return {};
}

class ComfyCloudService {
  constructor() {
    // Will be loaded dynamically on each use
  }

  // Get API key - reads directly from config.json every time (always fresh!)
  getApiKey() {
    const config = getConfig();
    const apiKey = config.comfyCloud?.apiKey || process.env.COMFY_CLOUD_API_KEY || '';
    return sanitizeApiKey(apiKey);
  }

  // Get base URL - reads directly from config.json every time
  getBaseURL() {
    const config = getConfig();
    return (config.comfyCloud?.baseUrl || process.env.COMFY_CLOUD_BASE_URL || 'https://cloud.comfy.org').trim();
  }

  reloadConfig() {
    // No-op - we read directly from file now, so no reload needed
    console.log('Config reloaded (reading from config.json on demand)');
  }

  getHeaders() {
    // Read API key directly from config.json (always fresh!)
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('API key is not set or invalid. Please configure it in the admin panel.');
    }
    return {
      'X-API-Key': apiKey,
    };
  }

  async uploadImage(imagePath, type = 'input') {
    try {
      if (!fs.existsSync(imagePath)) {
        throw new Error(`Image file not found: ${imagePath}`);
      }

      const formData = new FormData();
      formData.append('image', fs.createReadStream(imagePath));
      formData.append('type', type);
      formData.append('overwrite', 'true');

      console.log(`Uploading image to Comfy Cloud: ${path.basename(imagePath)} (type: ${type})`);

      const response = await axios.post(
        `${this.getBaseURL()}/api/upload/image`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            ...this.getHeaders(),
          },
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
        }
      );

      // Comfy Cloud API returns: { name: "filename.jpg", subfolder: "", type: "input" }
      // The 'name' field contains the filename to use in workflows
      // Note: subfolder is ignored in cloud storage (flat namespace per API docs)
      const result = response.data;
      console.log('Upload response:', result);
      
      if (!result.name && !result.filename) {
        console.warn('Upload response missing filename field:', result);
        // Fallback to basename if response structure is unexpected
        return {
          name: path.basename(imagePath),
          filename: path.basename(imagePath),
          subfolder: '',
          type: type
        };
      }

      return result;
    } catch (error) {
      console.error('Image upload error:', error.response?.status, error.response?.data || error.message);
      if (error.response?.status === 401) {
        throw new Error('Unauthorized: Invalid API key');
      } else if (error.response?.status === 402) {
        throw new Error('Insufficient credits');
      } else if (error.response?.status === 429) {
        throw new Error('Subscription inactive');
      }
      throw new Error(`Failed to upload image: ${error.response?.data?.error || error.message}`);
    }
  }

  async submitWorkflow(workflow) {
    try {
      // Check if workflow contains Partner Nodes (like GeminiImage2Node)
      // Partner Nodes require API key in extra_data field (per Comfy Cloud API docs)
      let hasPartnerNodes = false;
      try {
        hasPartnerNodes = this.hasPartnerNodes(workflow);
      } catch (error) {
        console.warn('Error checking for Partner Nodes:', error.message);
      }
      
      const payload = {
        prompt: workflow
      };
      
      // Add extra_data with API key if workflow contains Partner Nodes
      if (hasPartnerNodes) {
        payload.extra_data = {
          api_key_comfy_org: this.getApiKey()
        };
        console.log('Workflow contains Partner Nodes, adding API key to extra_data');
      }

      console.log('Submitting workflow payload:', JSON.stringify(payload, null, 2).substring(0, 500) + '...');
      
      const response = await axios.post(
        `${this.getBaseURL()}/api/prompt`,
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
            ...this.getHeaders(),
          },
        }
      );

      console.log('Workflow submission response:', response.status, response.data);
      return response.data;
    } catch (error) {
      console.error('Workflow submission error:', error.response?.status, error.response?.data || error.message);
      if (error.response?.data) {
        console.error('Error details:', JSON.stringify(error.response.data, null, 2));
      }
      throw new Error(`Failed to submit workflow: ${error.response?.data?.error || error.response?.data?.message || error.message}`);
    }
  }

  // Check if workflow contains Partner Nodes that require API key
  hasPartnerNodes(workflow) {
    if (!workflow || typeof workflow !== 'object') {
      return false;
    }

    // List of known Partner Node class types
    const partnerNodeTypes = [
      'GeminiImage2Node',
      'FluxProNode',
      'IdeogramNode',
      // Add other Partner Node types as needed
    ];

    // Check all nodes in the workflow
    for (const nodeId of Object.keys(workflow)) {
      const node = workflow[nodeId];
      if (node && node.class_type) {
        if (partnerNodeTypes.includes(node.class_type)) {
          return true;
        }
      }
    }

    return false;
  }

  async getJobStatus(promptId) {
    try {
      // Use the correct Comfy Cloud API endpoint
      const response = await axios.get(
        `${this.getBaseURL()}/api/job/${promptId}/status`,
        {
          headers: this.getHeaders(),
        }
      );
      
      // The response structure may vary, return the data
      // According to API docs, this might include outputs
      console.log(`Job status response for ${promptId}:`, JSON.stringify(response.data).substring(0, 500));
      return response.data;
    } catch (error) {
      // If job status endpoint fails, check queue as fallback
      if (error.response?.status === 404) {
        // Job might not exist yet or might be in queue
        try {
          const queueResponse = await axios.get(
            `${this.getBaseURL()}/api/queue`,
            {
              headers: this.getHeaders(),
            }
          );
          
          const queue = queueResponse.data;
          // Check if job is in running queue
          if (queue.queue_running && Array.isArray(queue.queue_running)) {
            const runningJob = queue.queue_running.find(j => j && (j[1] === promptId || j[2]?.prompt_id === promptId));
            if (runningJob) {
              return { status: 'processing', prompt_id: promptId };
            }
          }
          // Check if job is in pending queue
          if (queue.queue_pending && Array.isArray(queue.queue_pending)) {
            const pendingJob = queue.queue_pending.find(j => j && (j[1] === promptId || j[2]?.prompt_id === promptId));
            if (pendingJob) {
              return { status: 'pending', prompt_id: promptId };
            }
          }
        } catch (queueError) {
          console.error('Queue check error:', queueError.message);
        }
      }
      
      console.error('Job status error:', error.response?.data || error.message);
      // Return null to indicate job status unknown (might still be processing)
      return null;
    }
  }

  async getQueueStatus() {
    try {
      const response = await axios.get(
        `${this.getBaseURL()}/api/queue`,
        {
          headers: this.getHeaders(),
        }
      );

      return response.data;
    } catch (error) {
      console.error('Queue status error:', error.response?.data || error.message);
      throw new Error(`Failed to get queue status: ${error.message}`);
    }
  }

  // Get full job details including outputs (per Comfy Cloud API docs)
  // Endpoint: GET /api/jobs/{job_id} (note: plural "jobs")
  // This endpoint returns full job details including outputs, preview_output, and outputs_count
  async getJobDetails(promptId) {
    try {
      console.log(`Fetching job details from ${this.baseURL}/api/jobs/${promptId}`);
      const response = await axios.get(
        `${this.getBaseURL()}/api/jobs/${promptId}`,
        {
          headers: this.getHeaders(),
        }
      );
      
      console.log(`Job details response for ${promptId}:`, JSON.stringify(response.data).substring(0, 1000));
      
      // Response should include: outputs, preview_output, outputs_count
      // outputs format: { "node_id": { "images": [{ "filename": "...", "subfolder": "", "type": "output" }] } }
      return response.data;
    } catch (error) {
      console.error('Job details error:', error.response?.status, error.response?.data || error.message);
      if (error.response?.status === 404) {
        // Job might not exist or endpoint might be different
        console.log(`Job details endpoint returned 404, trying alternative endpoint...`);
        // Try the singular form as fallback
        try {
          const altResponse = await axios.get(
            `${this.getBaseURL()}/api/job/${promptId}`,
            {
              headers: this.getHeaders(),
            }
          );
          console.log(`Alternative endpoint response:`, JSON.stringify(altResponse.data).substring(0, 500));
          return altResponse.data;
        } catch (altError) {
          console.log(`Alternative endpoint also failed:`, altError.message);
          return null;
        }
      }
      throw new Error(`Failed to get job details: ${error.message}`);
    }
  }

  async downloadOutput(outputPath, subfolder = '', type = 'output') {
    try {
      // Comfy Cloud returns a 302 redirect to a signed URL
      // Use redirect: "manual" to get the location header without following (per API docs)
      const response = await axios.get(
        `${this.getBaseURL()}/api/view`,
        {
          params: { 
            filename: outputPath, 
            subfolder: subfolder || '', 
            type: type || 'output' 
          },
          headers: this.getHeaders(),
          maxRedirects: 0,
          validateStatus: (status) => status === 302 || status === 301,
        }
      );

      // Get the redirect URL from location header
      const redirectUrl = response.headers.location;
      if (!redirectUrl) {
        throw new Error('No redirect URL in response');
      }

      console.log('Following redirect to signed URL...');
      // Fetch from signed URL without auth headers (per Comfy Cloud API docs)
      const redirectResponse = await axios.get(redirectUrl, {
        responseType: 'arraybuffer',
        // Don't send auth headers to the signed URL
        headers: {},
      });
      
      return redirectResponse.data;
    } catch (error) {
      // If it's a redirect error, try to get the location
      if (error.response && (error.response.status === 302 || error.response.status === 301)) {
        const redirectUrl = error.response.headers.location;
        if (redirectUrl) {
          console.log('Following redirect from error response...');
          const redirectResponse = await axios.get(redirectUrl, {
            responseType: 'arraybuffer',
            headers: {},
          });
          return redirectResponse.data;
        }
      }
      console.error('Download error:', error.response?.status, error.response?.data || error.message);
      throw new Error(`Failed to download output: ${error.message}`);
    }
  }

  createWebSocketConnection(promptId) {
    return new Promise((resolve, reject) => {
      // Use token parameter instead of header for WebSocket (per Comfy Cloud API docs)
      const baseURL = this.getBaseURL();
      const wsUrl = baseURL.replace('https://', 'wss://').replace('http://', 'ws://');
      const clientId = promptId || `client_${Date.now()}`;
      const ws = new WebSocket(`${wsUrl}/ws?clientId=${clientId}&token=${this.getApiKey()}`);

      ws.on('open', () => {
        console.log('WebSocket connected for prompt:', promptId);
        resolve(ws);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        reject(error);
      });

      // Message handler will be set up by the caller
      // This function just creates and returns the connection
    });
  }

  async pollJobStatus(promptId, onProgress, timeout = 300000) {
    const startTime = Date.now();
    const pollInterval = 2000; // Poll every 2 seconds

    return new Promise((resolve, reject) => {
      const poll = async () => {
        try {
          if (Date.now() - startTime > timeout) {
            reject(new Error('Job timeout'));
            return;
          }

          const status = await this.getJobStatus(promptId);
          
          if (status && status.length > 0) {
            const job = status[0];
            if (job.status === 'completed') {
              resolve(job);
            } else if (job.status === 'failed') {
              reject(new Error('Job failed'));
            } else {
              if (onProgress) {
                onProgress({ status: 'processing', progress: job.progress || 0 });
              }
              setTimeout(poll, pollInterval);
            }
          } else {
            // Job still in queue or processing
            if (onProgress) {
              onProgress({ status: 'processing', progress: 0 });
            }
            setTimeout(poll, pollInterval);
          }
        } catch (error) {
          // If job not found, it might still be processing
          if (onProgress) {
            onProgress({ status: 'processing', progress: 0 });
          }
          setTimeout(poll, pollInterval);
        }
      };

      poll();
    });
  }
}

module.exports = new ComfyCloudService();
