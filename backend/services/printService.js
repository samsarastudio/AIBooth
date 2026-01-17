const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const execAsync = promisify(exec);
const PRINTER_NAME = process.env.PRINTER_NAME || 'default';

class PrintService {
  async printImage(imageUrl, options = {}) {
    try {
      // Download image if it's a URL
      let imagePath;
      
      if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
        // Download the image
        const response = await axios.get(imageUrl, {
          responseType: 'arraybuffer',
        });
        
        const tempPath = path.join(__dirname, '../uploads', `print_${Date.now()}.jpg`);
        fs.writeFileSync(tempPath, response.data);
        imagePath = tempPath;
      } else if (fs.existsSync(imageUrl)) {
        imagePath = imageUrl;
      } else {
        // Assume it's a relative path
        imagePath = path.resolve(imageUrl);
      }

      if (!fs.existsSync(imagePath)) {
        throw new Error('Image file not found');
      }

      // Use lp command to print (Linux/CUPS)
      const printer = options.printer || PRINTER_NAME;
      const copies = options.copies || 1;
      const fitToPage = options.fitToPage !== false; // Default true

      let command = `lp -d ${printer} -n ${copies}`;
      
      if (fitToPage) {
        command += ' -o fit-to-page';
      }

      // Add image scaling options
      command += ` "${imagePath}"`;

      const { stdout, stderr } = await execAsync(command);

      // Clean up temporary file if it was downloaded
      if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
        setTimeout(() => {
          try {
            fs.unlinkSync(imagePath);
          } catch (err) {
            console.error('Error cleaning up temp file:', err);
          }
        }, 5000);
      }

      if (stderr && !stderr.includes('request id is')) {
        console.warn('Print command stderr:', stderr);
      }

      return {
        success: true,
        message: 'Print job submitted',
        jobId: stdout.trim(),
      };
    } catch (error) {
      console.error('Print error:', error);
      throw new Error(`Failed to print: ${error.message}`);
    }
  }

  async getPrinterStatus() {
    try {
      const { stdout } = await execAsync('lpstat -p');
      return {
        success: true,
        status: stdout,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async listPrinters() {
    try {
      const { stdout } = await execAsync('lpstat -p -d');
      return {
        success: true,
        printers: stdout,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

module.exports = new PrintService();
