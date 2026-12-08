const NodeCache = require('node-cache');

// 60-second TTL for doctor list caching
const cache = new NodeCache({ stdTTL: 60 });

module.exports = cache;
