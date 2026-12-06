export default (fonction) => (req, res, next) =>
  Promise.resolve(fonction(req, res, next)).catch(next)