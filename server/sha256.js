var crypto;

crypto = require("crypto");

module.exports = function(value) {
  return crypto.createHash("sha256").update(String(value), "utf8").digest("hex");
};
