const ENC_KEY_NAME = "bf_enc_key";
const XOR_KEY = "bizfactory_enc_2026";

function getXorKey(): string {
  let key = localStorage.getItem(ENC_KEY_NAME);
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem(ENC_KEY_NAME, key);
  }
  return key;
}

function xorCrypt(data: string, key: string): string {
  let result = "";
  for (let i = 0; i < data.length; i++) {
    result += String.fromCharCode(data.charCodeAt(i) ^ key.charCodeAt(i % key.length) ^ XOR_KEY.charCodeAt(i % XOR_KEY.length));
  }
  return btoa(result);
}

function xorDecrypt(encoded: string, key: string): string | null {
  try {
    const data = atob(encoded);
    let result = "";
    for (let i = 0; i < data.length; i++) {
      result += String.fromCharCode(data.charCodeAt(i) ^ key.charCodeAt(i % key.length) ^ XOR_KEY.charCodeAt(i % XOR_KEY.length));
    }
    return result;
  } catch {
    return null;
  }
}

export async function encryptLocal(value: string): Promise<string> {
  return xorCrypt(value, getXorKey());
}

export async function decryptLocal(encrypted: string): Promise<string | null> {
  return xorDecrypt(encrypted, getXorKey());
}
