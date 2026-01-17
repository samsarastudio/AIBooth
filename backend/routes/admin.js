const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const comfyCloud = require('../services/comfyCloud');

// Get full API key (for display purposes in admin panel)
// Note: This route must be defined BEFORE /config to avoid route conflicts
router.get('/config/full', (req, res) => {
  const config = getConfig();
  const apiKey = config.comfyCloud?.apiKey || process.env.COMFY_CLOUD_API_KEY || '';
  const baseUrl = config.comfyCloud?.baseUrl || process.env.COMFY_CLOUD_BASE_URL || 'https://cloud.comfy.org';
  
  res.json({
    comfyCloudApiKey: apiKey,
    comfyCloudBaseUrl: baseUrl,
    hasApiKey: !!apiKey,
  });
});

// Helper to read config.json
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

// Get configuration (API key is masked for security)
router.get('/config', (req, res) => {
  const config = getConfig();
  const apiKey = config.comfyCloud?.apiKey || process.env.COMFY_CLOUD_API_KEY || '';
  const baseUrl = config.comfyCloud?.baseUrl || process.env.COMFY_CLOUD_BASE_URL || 'https://cloud.comfy.org';
  const resultTimeout = config.app?.resultTimeout || 15000; // Default 15 seconds
  const autoReturnEnabled = config.app?.autoReturnEnabled !== false; // Default true (enabled)
  
  // Get workflow prompts from config
  const workflowPrompt = config.workflow?.prompt || '';
  const systemPrompt = config.workflow?.systemPrompt || '';
  
  res.json({
    comfyCloudApiKey: apiKey ? `${apiKey.substring(0, 4)}...${apiKey.substring(apiKey.length - 4)}` : '',
    comfyCloudBaseUrl: baseUrl,
    hasApiKey: !!apiKey,
    resultTimeout: resultTimeout,
    autoReturnEnabled: autoReturnEnabled,
    workflowPrompt: workflowPrompt,
    systemPrompt: systemPrompt,
  });
});

  // Update configuration (writes to config.json)
  router.post('/config', async (req, res) => {
    try {
      let { comfyCloudApiKey, comfyCloudBaseUrl, resultTimeout, autoReturnEnabled, workflowPrompt, systemPrompt } = req.body;
    
    // Sanitize API key (remove invalid characters that could cause header errors)
    if (comfyCloudApiKey) {
      comfyCloudApiKey = comfyCloudApiKey
        .replace(/[\r\n\t]/g, '') // Remove newlines, carriage returns, tabs
        .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
        .trim();
    }
    if (comfyCloudBaseUrl) {
      comfyCloudBaseUrl = comfyCloudBaseUrl.trim();
    }
    
    // Check if API key is a placeholder - if so, preserve existing key
    const isPlaceholder = !comfyCloudApiKey || comfyCloudApiKey === '••••••••' || /^[•\*\\.]+$/.test(comfyCloudApiKey);
    
    if (isPlaceholder) {
      // Read existing config to preserve API key
      const existingConfig = getConfig();
      const existingApiKey = existingConfig.comfyCloud?.apiKey || process.env.COMFY_CLOUD_API_KEY;
      if (existingApiKey) {
        comfyCloudApiKey = existingApiKey;
        console.log('✅ Preserving existing API key (placeholder was provided)');
      } else {
        return res.status(400).json({ error: 'Comfy Cloud API key is required. Please enter a valid API key.' });
      }
    }
    
    if (!comfyCloudApiKey || comfyCloudApiKey.trim() === '') {
      return res.status(400).json({ error: 'Comfy Cloud API key is required and cannot be empty' });
    }

    // Save to JSON config file in project root (more reliable than .env)
    const configPath = path.join(__dirname, '../../config.json');
    
    // Read existing config if it exists
    let config = {};
    if (fs.existsSync(configPath)) {
      try {
        const configContent = fs.readFileSync(configPath, 'utf8');
        config = JSON.parse(configContent);
      } catch (error) {
        console.warn('Failed to parse existing config.json, creating new one:', error.message);
        config = {};
      }
    }
    
    // Update config with new values
    config.comfyCloud = config.comfyCloud || {};
    config.comfyCloud.apiKey = comfyCloudApiKey;
    if (comfyCloudBaseUrl) {
      config.comfyCloud.baseUrl = comfyCloudBaseUrl;
    }
    
    // Update app settings (like result timeout and auto-return)
    config.app = config.app || {};
    if (resultTimeout !== undefined && resultTimeout !== null) {
      const timeoutValue = parseInt(resultTimeout, 10);
      if (!isNaN(timeoutValue) && timeoutValue > 0) {
        config.app.resultTimeout = timeoutValue;
        console.log(`✅ Result timeout set to ${timeoutValue}ms`);
      }
    }
    if (autoReturnEnabled !== undefined && autoReturnEnabled !== null) {
      config.app.autoReturnEnabled = Boolean(autoReturnEnabled);
      console.log(`✅ Auto-return enabled: ${config.app.autoReturnEnabled}`);
    }
    
    // Update workflow prompts
    config.workflow = config.workflow || {};
    if (workflowPrompt !== undefined && workflowPrompt !== null) {
      config.workflow.prompt = workflowPrompt.trim();
      console.log(`✅ Workflow prompt updated (${config.workflow.prompt.length} characters)`);
    }
    if (systemPrompt !== undefined && systemPrompt !== null) {
      config.workflow.systemPrompt = systemPrompt.trim();
      console.log(`✅ System prompt updated (${config.workflow.systemPrompt.length} characters)`);
    }
    
    // Ensure directory exists
    const configDir = path.dirname(configPath);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
      console.log(`Created directory for config file: ${configDir}`);
    }
    
    // Write config to JSON file with proper formatting
    const configJson = JSON.stringify(config, null, 2);
    fs.writeFileSync(configPath, configJson, { encoding: 'utf8', flag: 'w' });
    
    // Verify the file was written correctly
    if (fs.existsSync(configPath)) {
      try {
        const writtenContent = fs.readFileSync(configPath, 'utf8');
        const writtenConfig = JSON.parse(writtenContent);
        if (writtenConfig.comfyCloud && writtenConfig.comfyCloud.apiKey === comfyCloudApiKey) {
          console.log(`✅ Updated config.json file at ${configPath}`);
          console.log(`✅ COMFY_CLOUD_API_KEY saved successfully`);
          console.log(`✅ The API key will persist across server restarts (loaded from config.json)`);
          
          // Verify file permissions (should be readable)
          try {
            fs.accessSync(configPath, fs.constants.R_OK);
            console.log(`✅ config.json file is readable`);
          } catch (err) {
            console.warn(`⚠️  Warning: config.json file may not be readable: ${err.message}`);
          }
        } else {
          console.error(`❌ Warning: config.json written but API key doesn't match`);
        }
      } catch (error) {
        console.error(`❌ Error verifying config.json:`, error.message);
      }
    } else {
      console.error(`❌ Error: config.json file was not created at ${configPath}`);
    }

    // Update environment variable for immediate use (optional, since we read from file now)
    process.env.COMFY_CLOUD_API_KEY = comfyCloudApiKey; // Already sanitized above
    if (comfyCloudBaseUrl) {
      process.env.COMFY_CLOUD_BASE_URL = comfyCloudBaseUrl.trim();
    }
    
    // No need to reload - service reads directly from config.json on each use!

    // Get updated config for response
    const updatedConfig = getConfig();
    
    res.json({ 
      success: true, 
      message: 'Configuration saved successfully! All settings have been saved to config.json and will persist across server restarts. Changes are active immediately.',
      config: {
        comfyCloudApiKey: `${comfyCloudApiKey.substring(0, 4)}...${comfyCloudApiKey.substring(comfyCloudApiKey.length - 4)}`,
        comfyCloudBaseUrl: comfyCloudBaseUrl || 'https://cloud.comfy.org',
        hasApiKey: true,
        resultTimeout: updatedConfig.app?.resultTimeout || 15000,
        autoReturnEnabled: updatedConfig.app?.autoReturnEnabled !== false,
        workflowPrompt: updatedConfig.workflow?.prompt || '',
        systemPrompt: updatedConfig.workflow?.systemPrompt || '',
      }
    });
  } catch (error) {
    console.error('Update config error:', error);
    res.status(500).json({ error: 'Failed to update configuration' });
  }
});

// Test API key connection
router.post('/config/test', async (req, res) => {
  try {
    let { comfyCloudApiKey, comfyCloudBaseUrl } = req.body;
    
    if (!comfyCloudApiKey) {
      return res.status(400).json({ error: 'API key is required' });
    }

    // Sanitize API key (same as save endpoint)
    comfyCloudApiKey = comfyCloudApiKey
      .replace(/[\r\n\t]/g, '') // Remove newlines, carriage returns, tabs
      .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
      .trim();
    
    // Validate API key after sanitization
    if (!comfyCloudApiKey || comfyCloudApiKey.length === 0) {
      return res.status(400).json({ error: 'API key is required and cannot be empty' });
    }
    
    // Check if API key looks like a placeholder
    if (comfyCloudApiKey === '••••••••' || /^[•\*\.]+$/.test(comfyCloudApiKey)) {
      return res.status(400).json({ error: 'Please enter a valid API key (not a placeholder)' });
    }

    const baseUrl = (comfyCloudBaseUrl || 'https://cloud.comfy.org').trim();
    
    // Test the API key by making a simple request
    const axios = require('axios');
    const testResponse = await axios.get(`${baseUrl}/api/queue`, {
      headers: {
        'X-API-Key': comfyCloudApiKey,
      },
      timeout: 10000,
    });

    res.json({ 
      success: true, 
      message: 'API key is valid and connection successful',
      queueStatus: testResponse.data,
    });
  } catch (error) {
    console.error('API key test error:', error.response?.data || error.message);
    res.status(400).json({ 
      success: false,
      error: error.response?.data?.error || error.message || 'Failed to connect with API key',
    });
  }
});

module.exports = router;
