import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './AdminPanel.css';

const API_BASE = process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:3000/api';

function AdminPanel() {
  const [activeTab, setActiveTab] = useState('config');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Config state
  const [config, setConfig] = useState({
    comfyCloudApiKey: '',
    comfyCloudBaseUrl: 'https://cloud.comfy.org',
    hasApiKey: false,
    resultTimeout: 15000,
    autoReturnEnabled: true,
    workflowPrompt: '',
    systemPrompt: '',
  });
  const [showApiKey, setShowApiKey] = useState(false);
  const [fullApiKey, setFullApiKey] = useState('');
  const [configRefreshKey, setConfigRefreshKey] = useState(0);

  // Data states
  const [outfits, setOutfits] = useState([]);

  // Form states
  const [editingOutfit, setEditingOutfit] = useState(null);

  useEffect(() => {
    loadConfig();
    loadOutfits();
  }, []);

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 5000);
  };

  // Config functions
  const loadConfig = async () => {
    try {
      const response = await axios.get(`${API_BASE}/admin/config`);
      setConfig(response.data);
      setConfigRefreshKey(prev => prev + 1); // Force form remount with new values
    } catch (error) {
      console.error('Failed to load config:', error);
    }
  };

  const loadFullApiKey = async () => {
    try {
      const response = await axios.get(`${API_BASE}/admin/config/full`);
      setFullApiKey(response.data.comfyCloudApiKey || '');
      setShowApiKey(true);
    } catch (error) {
      console.error('Failed to load full API key:', error);
      showMessage('error', 'Failed to load API key');
    }
  };

  const toggleShowApiKey = () => {
    if (!showApiKey && !fullApiKey) {
      loadFullApiKey();
    } else {
      setShowApiKey(!showApiKey);
    }
  };

  const saveConfig = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const formData = new FormData(e.target);
      const apiKey = formData.get('apiKey');
      const baseUrl = formData.get('baseUrl') || 'https://cloud.comfy.org';
      const resultTimeout = parseInt(formData.get('resultTimeout') || '15000', 10);
      // Checkbox: checked = 'on', unchecked = null
      const autoReturnEnabled = formData.get('autoReturnEnabled') === 'on';
      const workflowPrompt = formData.get('workflowPrompt') || '';
      const systemPrompt = formData.get('systemPrompt') || '';

      await axios.post(`${API_BASE}/admin/config`, {
        comfyCloudApiKey: apiKey,
        comfyCloudBaseUrl: baseUrl,
        resultTimeout: resultTimeout,
        autoReturnEnabled: autoReturnEnabled,
        workflowPrompt: workflowPrompt,
        systemPrompt: systemPrompt,
      });

      showMessage('success', 'Configuration saved successfully!');
      loadConfig();
    } catch (error) {
      showMessage('error', error.response?.data?.error || 'Failed to save configuration');
    } finally {
      setLoading(false);
    }
  };

  const testApiKey = async (apiKey, baseUrl) => {
    // If apiKey is the placeholder, use the actual key from config
    if (!apiKey || apiKey === '••••••••' || apiKey.trim() === '') {
      if (config.hasApiKey) {
        showMessage('error', 'Please enter a new API key to test, or save the current configuration first.');
        return;
      } else {
        showMessage('error', 'Please enter an API key to test.');
        return;
      }
    }
    
    setLoading(true);
    try {
      const response = await axios.post(`${API_BASE}/admin/config/test`, {
        comfyCloudApiKey: apiKey,
        comfyCloudBaseUrl: baseUrl,
      });
      showMessage('success', 'API key is valid! Connection successful.');
    } catch (error) {
      showMessage('error', error.response?.data?.error || 'API key test failed');
    } finally {
      setLoading(false);
    }
  };

  // Theme functions (using outfits API endpoint)
  const loadOutfits = async () => {
    try {
      const response = await axios.get(`${API_BASE}/outfits`);
      setOutfits(response.data);
    } catch (error) {
      console.error('Failed to load themes:', error);
    }
  };

  const uploadImage = async (file) => {
    const formData = new FormData();
    formData.append('image', file);
    
    const response = await axios.post(`${API_BASE}/upload/image`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    
    return response.data.imageUrl;
  };

  const saveOutfit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const formData = new FormData(e.target);
      let imageUrl = editingOutfit?.image_url || null;
      
      // Upload image if a new one is selected
      const imageFile = formData.get('image');
      if (imageFile && imageFile.size > 0) {
        try {
          imageUrl = await uploadImage(imageFile);
        } catch (uploadError) {
          showMessage('error', 'Failed to upload image: ' + (uploadError.response?.data?.error || uploadError.message));
          setLoading(false);
          return;
        }
      }
      
      const data = {
        name: formData.get('name'),
        description: formData.get('description') || '',
        prompt_template: formData.get('prompt_template') || '',
        ...(imageUrl !== null && { image_url: imageUrl }),
      };

      if (editingOutfit && editingOutfit.id) {
        await axios.put(`${API_BASE}/outfits/${editingOutfit.id}`, data);
        showMessage('success', 'Theme updated successfully!');
      } else {
        await axios.post(`${API_BASE}/outfits`, data);
        showMessage('success', 'Theme created successfully!');
      }

      setEditingOutfit(null);
      loadOutfits();
    } catch (error) {
      showMessage('error', error.response?.data?.error || 'Failed to save theme');
    } finally {
      setLoading(false);
    }
  };

  const deleteOutfit = async (id) => {
    if (!window.confirm('Are you sure you want to delete this theme?')) return;
    
    setLoading(true);
    try {
      await axios.delete(`${API_BASE}/outfits/${id}`);
      showMessage('success', 'Theme deleted successfully!');
      loadOutfits();
    } catch (error) {
      showMessage('error', error.response?.data?.error || 'Failed to delete theme');
    } finally {
      setLoading(false);
    }
  };


  // Prompt functions

  return (
    <div className="admin-panel">
      <div className="admin-header">
        <h1>AI Photo Studio - Admin Panel</h1>
        <div className="admin-nav">
          <button 
            className={activeTab === 'config' ? 'active' : ''}
            onClick={() => setActiveTab('config')}
          >
            Configuration
          </button>
          <button 
            className={activeTab === 'outfits' ? 'active' : ''}
            onClick={() => setActiveTab('outfits')}
          >
            Themes
          </button>
        </div>
      </div>

      {message.text && (
        <div className={`admin-message ${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="admin-content">
        {activeTab === 'config' && (
          <div className="admin-section">
            <h2>Comfy Cloud Configuration</h2>
            <form key={`config-form-${configRefreshKey}`} onSubmit={saveConfig} className="admin-form">
              <div className="form-group">
                <label>Comfy Cloud API Key</label>
                <input
                  type="password"
                  name="apiKey"
                  placeholder="Enter your Comfy Cloud API key"
                  required
                  defaultValue={config.hasApiKey ? '••••••••' : ''}
                />
                {config.hasApiKey && (
                  <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <small>Current key: {showApiKey ? (fullApiKey || config.comfyCloudApiKey) : config.comfyCloudApiKey}</small>
                    <button
                      type="button"
                      onClick={toggleShowApiKey}
                      style={{
                        padding: '0.25rem 0.75rem',
                        fontSize: '0.875rem',
                        backgroundColor: showApiKey ? '#dc3545' : '#007bff',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        transition: 'background-color 0.2s'
                      }}
                      onMouseOver={(e) => e.target.style.backgroundColor = showApiKey ? '#c82333' : '#0056b3'}
                      onMouseOut={(e) => e.target.style.backgroundColor = showApiKey ? '#dc3545' : '#007bff'}
                    >
                      {showApiKey ? 'Hide Key' : 'Show Full Key'}
                    </button>
                  </div>
                )}
              </div>
              <div className="form-group">
                <label>Comfy Cloud Base URL</label>
                <input
                  type="url"
                  name="baseUrl"
                  placeholder="https://cloud.comfy.org"
                  defaultValue={config.comfyCloudBaseUrl}
                />
              </div>
              <div className="form-group">
                <label>Result Screen Timeout (milliseconds)</label>
                <input
                  type="number"
                  name="resultTimeout"
                  placeholder="15000"
                  min="1000"
                  step="1000"
                  defaultValue={config.resultTimeout || 15000}
                />
                <small>Time in milliseconds before automatically returning to attract screen (default: 15000 = 15 seconds)</small>
              </div>
              
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    name="autoReturnEnabled"
                    defaultChecked={config.autoReturnEnabled !== false}
                    style={{ width: 'auto', margin: 0 }}
                  />
                  <span>Enable Auto-Return Timer</span>
                </label>
                <small>If enabled, the result screen will automatically return to the attract screen after the timeout. If disabled, users must manually click to return.</small>
              </div>
              
              <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '2px solid rgba(255, 255, 255, 0.2)' }}>
                <h3 style={{ color: '#ffffff', marginBottom: '1rem' }}>Workflow Prompts</h3>
                
                <div className="form-group">
                  <label>Workflow Prompt</label>
                  <textarea
                    name="workflowPrompt"
                    rows="4"
                    placeholder="Enter the main prompt for image generation..."
                    defaultValue={config.workflowPrompt || ''}
                  />
                  <small>This is the main prompt sent to the AI model for image generation</small>
                </div>
                
                <div className="form-group">
                  <label>System Prompt</label>
                  <textarea
                    name="systemPrompt"
                    rows="6"
                    placeholder="Enter the system prompt (behavioral instructions)..."
                    defaultValue={config.systemPrompt || ''}
                  />
                  <small>This defines the AI's behavior and how it should interpret prompts</small>
                </div>
              </div>
              
              <div className="form-actions">
                <button type="submit" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Configuration'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const form = document.querySelector('.admin-form');
                    let apiKey = form.querySelector('input[name="apiKey"]').value;
                    const baseUrl = form.querySelector('input[name="baseUrl"]').value || 'https://cloud.comfy.org';
                    
                    // If API key is empty or placeholder, try to get the saved key from backend
                    if (!apiKey || apiKey === '••••••••' || apiKey.trim() === '') {
                      if (config.hasApiKey) {
                        // Get the actual API key from backend for testing
                        try {
                          const response = await axios.get(`${API_BASE}/admin/config`);
                          // We can't get the full key, so show a message
                          showMessage('error', 'Please enter a new API key in the field above to test it, or save the current configuration first.');
                          return;
                        } catch (error) {
                          showMessage('error', 'Please enter an API key to test.');
                          return;
                        }
                      } else {
                        showMessage('error', 'Please enter an API key to test.');
                        return;
                      }
                    }
                    
                    testApiKey(apiKey, baseUrl);
                  }}
                  disabled={loading}
                >
                  Test Connection
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'outfits' && (
          <div className="admin-section">
            <div className="section-header">
              <h2>Themes</h2>
              <button onClick={() => setEditingOutfit({})} className="btn-primary">
                + Add Theme
              </button>
            </div>

            {editingOutfit !== null && (
              <form onSubmit={saveOutfit} className="admin-form">
                <h3>{editingOutfit.id ? 'Edit Theme' : 'New Theme'}</h3>
                <div className="form-group">
                  <label>Name *</label>
                  <input
                    type="text"
                    name="name"
                    defaultValue={editingOutfit.name || ''}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea
                    name="description"
                    rows="3"
                    defaultValue={editingOutfit.description || ''}
                  />
                </div>
                <div className="form-group">
                  <label>Prompt Template</label>
                  <textarea
                    name="prompt_template"
                    rows="5"
                    defaultValue={editingOutfit.prompt_template || ''}
                    placeholder="Enter the prompt template for this theme style"
                  />
                </div>
                <div className="form-group">
                  <label>Theme Image</label>
                  {editingOutfit?.image_url && (
                    <div className="image-preview">
                      <img 
                        src={editingOutfit.image_url.startsWith('http') ? editingOutfit.image_url : `${API_BASE.replace('/api', '')}${editingOutfit.image_url}`} 
                        alt={editingOutfit.name}
                        style={{ maxWidth: '200px', maxHeight: '200px', marginBottom: '10px' }}
                      />
                    </div>
                  )}
                  <input
                    type="file"
                    name="image"
                    accept="image/*"
                  />
                  <small>Upload an image for this theme (JPEG, PNG, GIF, WebP - Max 10MB)</small>
                </div>
                <div className="form-actions">
                  <button type="submit" disabled={loading}>
                    {loading ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingOutfit(null)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="data-table">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Image</th>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {outfits.map((outfit) => (
                    <tr key={outfit.id}>
                      <td>{outfit.id}</td>
                      <td>
                        {outfit.image_url ? (
                          <img 
                            src={outfit.image_url.startsWith('http') ? outfit.image_url : `${API_BASE.replace('/api', '')}${outfit.image_url}`} 
                            alt={outfit.name}
                            style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '4px' }}
                          />
                        ) : (
                          <span style={{ color: '#9ca3af' }}>No image</span>
                        )}
                      </td>
                      <td>{outfit.name}</td>
                      <td>{outfit.description || '-'}</td>
                      <td>
                        <button
                          onClick={() => setEditingOutfit(outfit)}
                          className="btn-edit"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deleteOutfit(outfit.id)}
                          className="btn-delete"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}


      </div>
    </div>
  );
}

export default AdminPanel;
