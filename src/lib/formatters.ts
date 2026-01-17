export function formatOwnerName(ownerName: string): string {
  if (!ownerName) return '';

  // Check if the name is in "Last, First" format
  if (ownerName.includes(',')) {
    const parts = ownerName.split(',').map(part => part.trim());
    if (parts.length >= 2) {
      // Return as "First Last"
      return `${parts[1]} ${parts[0]}`;
    }
    // If it's just "Last," (with comma but no first name), return just the last name
    return parts[0];
  }

  // If no comma, return as-is (already in correct format or single name)
  return ownerName;
}
