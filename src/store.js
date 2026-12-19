const fs = require('fs');
const path = require('path');
const { createSeedData } = require('./seed');

class Store {
  constructor(filePath) {
    this.filePath = filePath;
    this.writeQueue = Promise.resolve();
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf8');
      this.data = JSON.parse(content);
    } else {
      this.data = createSeedData();
      this.saveSync();
    }
  }

  saveSync() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(temporaryPath, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(temporaryPath, this.filePath);
  }

  save() {
    const snapshot = JSON.stringify(this.data, null, 2);
    this.writeQueue = this.writeQueue.catch(() => {}).then(() => {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
      return fs.promises.writeFile(temporaryPath, snapshot, 'utf8')
        .then(() => fs.promises.rename(temporaryPath, this.filePath));
    });
    return this.writeQueue;
  }
}

module.exports = { Store };
