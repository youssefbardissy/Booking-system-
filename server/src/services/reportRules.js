// Rules for reporting a problem in a room.

const CATEGORIES = ['equipment', 'cleanliness', 'furniture', 'other'];
const MIN_LENGTH = 5;
const MAX_LENGTH = 500;

/** Returns an error message, or null when the report is valid. */
function validateReport({ category, description } = {}) {
  if (!CATEGORIES.includes(category)) return `Category must be one of: ${CATEGORIES.join(', ')}`;
  const text = String(description || '').trim();
  if (text.length < MIN_LENGTH) return `Describe the problem in at least ${MIN_LENGTH} characters`;
  if (text.length > MAX_LENGTH) return `Keep the description under ${MAX_LENGTH} characters`;
  return null;
}

module.exports = { CATEGORIES, MIN_LENGTH, MAX_LENGTH, validateReport };
