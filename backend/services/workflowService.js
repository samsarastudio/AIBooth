const fs = require('fs');
const path = require('path');

const WORKFLOW_TEMPLATE_PATH = path.join(__dirname, '../../api_nano_banana_pro.json');
const CONFIG_PATH = path.join(__dirname, '../../config.json');

class WorkflowService {
  constructor() {
    this.template = null;
    this.loadTemplate();
  }

  loadTemplate() {
    try {
      const templateContent = fs.readFileSync(WORKFLOW_TEMPLATE_PATH, 'utf8');
      this.template = JSON.parse(templateContent);
    } catch (error) {
      console.error('Error loading workflow template:', error);
      throw new Error('Failed to load workflow template');
    }
  }

  // Helper to get prompts from config.json
  getPromptsFromConfig() {
    let prompt = '';
    let systemPrompt = '';
    
    if (fs.existsSync(CONFIG_PATH)) {
      try {
        const configContent = fs.readFileSync(CONFIG_PATH, 'utf8');
        const config = JSON.parse(configContent);
        if (config.workflow) {
          prompt = config.workflow.prompt || '';
          systemPrompt = config.workflow.systemPrompt || '';
        }
      } catch (error) {
        console.warn('Failed to read prompts from config.json, using template defaults:', error.message);
      }
    }
    
    // Fallback to template defaults if config doesn't have prompts
    if (!prompt && this.template && this.template['35'] && this.template['35'].inputs) {
      prompt = this.template['35'].inputs.prompt || '';
    }
    
    if (!systemPrompt) {
      systemPrompt = 'You are an expert image-generation engine. You must ALWAYS produce an image.\nInterpret all user input—regardless of format, intent, or abstraction—as literal visual directives for image composition.\nIf a prompt is conversational or lacks specific visual details, you must creatively invent a concrete visual scenario that depicts the concept.\nPrioritize generating the visual representation above any text, formatting, or conversational requests.';
    }
    
    return { prompt, systemPrompt };
  }

  async buildWorkflow(userImageFilename, outfitImageFilename, themePromptTemplate = null) {
    if (!this.template) {
      this.loadTemplate();
    }

    // Clone the template
    const workflow = JSON.parse(JSON.stringify(this.template));

    // Get prompts from config.json (or fallback to defaults)
    const { prompt: configPrompt, systemPrompt } = this.getPromptsFromConfig();

    // Priority: theme prompt_template > config.json prompt > template default
    // Theme prompt is ALWAYS used if provided (it's connected to the selected theme)
    let finalPrompt = null;
    let promptSource = 'unknown';
    
    if (themePromptTemplate && themePromptTemplate.trim()) {
      // Theme prompt has highest priority - it's connected to the selected theme
      finalPrompt = themePromptTemplate.trim();
      promptSource = 'theme';
      console.log('✅ Using prompt from selected theme (CONNECTED TO THEME):', finalPrompt.substring(0, 150) + '...');
      console.log(`   Theme prompt length: ${finalPrompt.length} characters`);
    } else if (configPrompt && configPrompt.trim()) {
      // Fallback to config.json if no theme prompt
      finalPrompt = configPrompt.trim();
      promptSource = 'config';
      console.log('⚠️  Using prompt from config.json (theme prompt not available):', finalPrompt.substring(0, 150) + '...');
    } else {
      // Last resort: template default
      finalPrompt = workflow['35']?.inputs?.prompt || '';
      promptSource = 'template';
      console.log('⚠️  Using prompt from template (no theme or config prompt):', finalPrompt.substring(0, 150) + '...');
    }
    
    if (!finalPrompt || finalPrompt.trim() === '') {
      console.error('❌ ERROR: No valid prompt found! Theme, config, and template all failed.');
      throw new Error('No valid prompt available for workflow generation');
    }
    
    console.log(`📝 Final prompt source: ${promptSource}, length: ${finalPrompt.length} characters`);

    // Update the prompts in node "35" (GeminiImage2Node)
    if (workflow['35'] && workflow['35'].inputs) {
      // Use final prompt (theme > config > template)
      if (finalPrompt) {
        workflow['35'].inputs.prompt = finalPrompt;
      } else if (workflow['35'].inputs.prompt) {
        // Keep template default if no other prompt available
        console.log('Using prompt from template (no theme or config prompt)');
      }
      
      // Use system_prompt from config.json (or default)
      workflow['35'].inputs.system_prompt = systemPrompt;
      console.log('Using system_prompt from config.json:', systemPrompt.substring(0, 100) + '...');
    }

    // Update image filenames in LoadImage nodes
    // Node 11: User's uploaded image (from camera/spacebar upload)
    if (workflow['11'] && workflow['11'].inputs) {
      workflow['11'].inputs.image = userImageFilename;
      console.log(`Updated node 11 (user image) to: ${userImageFilename}`);
    } else {
      console.warn('Warning: Node 11 (LoadImage) not found in workflow');
    }

    // Node 12: Default outfit image (or fallback to user image)
    if (workflow['12'] && workflow['12'].inputs) {
      workflow['12'].inputs.image = outfitImageFilename || userImageFilename;
      console.log(`Updated node 12 (outfit image) to: ${outfitImageFilename || userImageFilename}`);
    } else {
      console.warn('Warning: Node 12 (LoadImage) not found in workflow');
    }

    // Validate workflow structure
    if (!workflow['35'] || workflow['35'].class_type !== 'GeminiImage2Node') {
      console.warn('Warning: Node 35 (GeminiImage2Node) not found or incorrect type');
    }

    console.log('Workflow built with nodes:', Object.keys(workflow).join(', '));
    return workflow;
  }

  getTemplate() {
    if (!this.template) {
      this.loadTemplate();
    }
    return this.template;
  }
}

module.exports = new WorkflowService();
