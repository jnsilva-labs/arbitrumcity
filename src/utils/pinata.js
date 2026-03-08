const PINATA_JWT = import.meta.env.VITE_PINATA_JWT;

export async function uploadImageToPinata(blob, filename) {
  const formData = new FormData();
  formData.append('file', blob, filename);
  formData.append('pinataMetadata', JSON.stringify({ name: filename }));

  const res = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
    method: 'POST',
    headers: { Authorization: `Bearer ${PINATA_JWT}` },
    body: formData,
  });

  if (!res.ok) throw new Error(`Pinata upload failed: ${res.status}`);
  const data = await res.json();
  return `ipfs://${data.IpfsHash}`;
}

export async function uploadMetadataToPinata(metadata, name) {
  const res = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PINATA_JWT}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pinataContent: metadata,
      pinataMetadata: { name },
    }),
  });

  if (!res.ok) throw new Error(`Pinata metadata upload failed: ${res.status}`);
  const data = await res.json();
  return `ipfs://${data.IpfsHash}`;
}
