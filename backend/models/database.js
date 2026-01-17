const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../database/studio.db');

class Database {
  constructor() {
    this.db = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(DB_PATH, (err) => {
        if (err) {
          console.error('Database connection error:', err);
          reject(err);
        } else {
          console.log('Connected to SQLite database');
          this.initializeTables().then(resolve).catch(reject);
        }
      });
    });
  }

  initializeTables() {
    return new Promise((resolve, reject) => {
      const queries = [
        `CREATE TABLE IF NOT EXISTS outfits (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          description TEXT,
          prompt_template TEXT,
          image_url TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS backgrounds (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          description TEXT,
          prompt_template TEXT,
          image_url TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`
      ];

      let completed = 0;
      queries.forEach((query) => {
        this.db.run(query, (err) => {
          if (err) {
            console.error('Table creation error:', err);
            reject(err);
          } else {
            completed++;
            if (completed === queries.length) {
              // Add image_url column to existing tables if it doesn't exist
              this.migrateTables().then(() => {
                this.seedDefaultData().then(resolve).catch(reject);
              }).catch(reject);
            }
          }
        });
      });
    });
  }

  migrateTables() {
    return new Promise((resolve, reject) => {
      // SQLite doesn't support ALTER TABLE ADD COLUMN IF NOT EXISTS directly
      // So we'll try to add the column and ignore errors if it already exists
      const migrations = [
        `ALTER TABLE outfits ADD COLUMN image_url TEXT`,
        `ALTER TABLE backgrounds ADD COLUMN image_url TEXT`
      ];

      let completed = 0;
      migrations.forEach((query) => {
        this.db.run(query, (err) => {
          // Ignore error if column already exists
          if (err && !err.message.includes('duplicate column')) {
            console.warn('Migration warning:', err.message);
          }
          completed++;
          if (completed === migrations.length) {
            resolve();
          }
        });
      });
    });
  }

  seedDefaultData() {
    // No default data to seed
    return Promise.resolve();
  }

  // Outfits
  getAllOutfits() {
    return new Promise((resolve, reject) => {
      this.db.all('SELECT * FROM outfits ORDER BY created_at DESC', (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  getOutfitById(id) {
    return new Promise((resolve, reject) => {
      this.db.get('SELECT * FROM outfits WHERE id = ?', [id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  createOutfit(name, description, promptTemplate, imageUrl = null) {
    return new Promise((resolve, reject) => {
      this.db.run(
        'INSERT INTO outfits (name, description, prompt_template, image_url) VALUES (?, ?, ?, ?)',
        [name, description, promptTemplate, imageUrl],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, name, description, prompt_template: promptTemplate, image_url: imageUrl });
        }
      );
    });
  }

  updateOutfit(id, name, description, promptTemplate, imageUrl = null) {
    return new Promise((resolve, reject) => {
      // If imageUrl is provided, update it; otherwise keep existing
      const query = imageUrl !== null
        ? 'UPDATE outfits SET name = ?, description = ?, prompt_template = ?, image_url = ? WHERE id = ?'
        : 'UPDATE outfits SET name = ?, description = ?, prompt_template = ? WHERE id = ?';
      const params = imageUrl !== null
        ? [name, description, promptTemplate, imageUrl, id]
        : [name, description, promptTemplate, id];
      
      this.db.run(query, params, function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  deleteOutfit(id) {
    return new Promise((resolve, reject) => {
      this.db.run('DELETE FROM outfits WHERE id = ?', [id], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  // Backgrounds
  getAllBackgrounds() {
    return new Promise((resolve, reject) => {
      this.db.all('SELECT * FROM backgrounds ORDER BY created_at DESC', (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  getBackgroundById(id) {
    return new Promise((resolve, reject) => {
      this.db.get('SELECT * FROM backgrounds WHERE id = ?', [id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  createBackground(name, description, promptTemplate, imageUrl = null) {
    return new Promise((resolve, reject) => {
      this.db.run(
        'INSERT INTO backgrounds (name, description, prompt_template, image_url) VALUES (?, ?, ?, ?)',
        [name, description, promptTemplate, imageUrl],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, name, description, prompt_template: promptTemplate, image_url: imageUrl });
        }
      );
    });
  }

  updateBackground(id, name, description, promptTemplate, imageUrl = null) {
    return new Promise((resolve, reject) => {
      // If imageUrl is provided, update it; otherwise keep existing
      const query = imageUrl !== null
        ? 'UPDATE backgrounds SET name = ?, description = ?, prompt_template = ?, image_url = ? WHERE id = ?'
        : 'UPDATE backgrounds SET name = ?, description = ?, prompt_template = ? WHERE id = ?';
      const params = imageUrl !== null
        ? [name, description, promptTemplate, imageUrl, id]
        : [name, description, promptTemplate, id];
      
      this.db.run(query, params, function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  deleteBackground(id) {
    return new Promise((resolve, reject) => {
      this.db.run('DELETE FROM backgrounds WHERE id = ?', [id], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }


  close() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) reject(err);
          else {
            console.log('Database connection closed');
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }
}

module.exports = new Database();
