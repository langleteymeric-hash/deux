const fs = require('fs');
const path = require('path');
const { createSeedData } = require('./seed');

function migrateData(data) {
  data.favorites = Array.isArray(data.favorites) ? data.favorites : [];
  data.profiles.forEach((profile) => {
    profile.gallery = Array.isArray(profile.gallery) ? profile.gallery : profile.photoUrl ? [profile.photoUrl] : [];
    profile.nickname = profile.nickname || '';
    profile.personality = profile.personality || '';
    profile.communicationStyle = profile.communicationStyle || '';
    profile.history = profile.history || profile.bio || '';
    profile.work = profile.work || '';
    profile.adult = Boolean(profile.adult);
    profile.allowRomance = profile.kind === 'utilisateur'
      ? profile.allowRomance !== false
      : Boolean(profile.allowRomance) && !profile.realPerson;
  });
  data.relationships.forEach((relationship) => {
    relationship.confidence = relationship.confidence || 0;
    relationship.attachement = relationship.attachement || 0;
    relationship.jalousie = relationship.jalousie || 0;
  });
  data.settings = data.settings || {};
  data.settings.apiKeys = data.settings.apiKeys || {};
  ['braveSearchApiKey', 'googleSearchApiKey', 'googleSearchCx', 'tmdbApiKey', 'aiApiKey', 'aiBaseUrl'].forEach((key) => {
    data.settings.apiKeys[key] = data.settings.apiKeys[key] || '';
  });
  data.settings.simulation = data.settings.simulation || { autoPost: true, intervalMinutes: 60 };
  data.meta = data.meta || { simulationCount: 0, lastSimulationAt: null };
  data.sessions = Array.isArray(data.sessions) ? data.sessions : [];
  return data;
}

class Store {
  constructor(filePath) {
    this.filePath = filePath;
    this.writeQueue = Promise.resolve();
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf8');
      this.data = migrateData(JSON.parse(content));
    } else {
      this.data = migrateData(createSeedData());
    }
    this.saveSync();
  }

  saveSync() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(temporaryPath, JSON.stringify(this.data, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(temporaryPath, this.filePath);
  }

  save() {
    const snapshot = JSON.stringify(this.data, null, 2);
    this.writeQueue = this.writeQueue.catch(() => {}).then(() => {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
      return fs.promises.writeFile(temporaryPath, snapshot, { encoding: 'utf8', mode: 0o600 })
        .then(() => fs.promises.rename(temporaryPath, this.filePath));
    });
    return this.writeQueue;
  }
}

module.exports = { Store, migrateData };
