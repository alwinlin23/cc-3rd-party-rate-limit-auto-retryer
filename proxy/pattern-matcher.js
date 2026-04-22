/**
 * 限流文案匹配器
 */

function isRateLimitError(body, patterns, matchMode = 'substring') {
  if (!body || !patterns || patterns.length === 0) {
    return false;
  }

  const bodyStr = typeof body === 'string' ? body : String(body);

  if (matchMode === 'regex') {
    return patterns.some((pattern) => {
      try {
        const regex = new RegExp(pattern, 'i');
        return regex.test(bodyStr);
      } catch {
        return false;
      }
    });
  }

  // substring 模式 (默认)
  const bodyLower = bodyStr.toLowerCase();
  return patterns.some((p) => bodyLower.includes(p.toLowerCase()));
}

module.exports = { isRateLimitError };
