const fs = require("fs");
const path = require("path");
const { cleanConfig } = require("../shared/schema");

class Store {
  constructor(dir) {
    this.file = path.join(dir, "config.json");
    let raw = null;
    try {
      raw = JSON.parse(fs.readFileSync(this.file, "utf8"));
    } catch (error) {
      // Keep an unreadable file for recovery rather than overwriting it.
      if (error.code !== "ENOENT") try { fs.renameSync(this.file, `${this.file}.broken`); } catch {}
    }
    this.config = cleanConfig(raw);
  }
  set(config) {
    this.config = cleanConfig(config);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 400);
    return this.config;
  }
  flush() {
    clearTimeout(this.timer);
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(this.config, null, 2));
    fs.renameSync(`${this.file}.tmp`, this.file);
  }
}
module.exports = { Store };
