crypto = require "crypto"

module.exports = (value)->
  crypto.createHash("sha256").update(String(value),"utf8").digest("hex")

