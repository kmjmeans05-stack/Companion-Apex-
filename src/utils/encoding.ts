export function encodeJsonToBase64(data: any): string {
  try {
    const jsonString = JSON.stringify(data);
    return btoa(jsonString);
  } catch (error) {
    console.error('Error encoding JSON to Base64:', error);
    return '';
  }
}

export function decodeBase64ToJson(base64: string): any {
  try {
    const jsonString = atob(base64);
    return JSON.parse(jsonString);
  } catch (error) {
    console.error('Error decoding Base64 to JSON:', error);
    return null;
  }
}
