const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

const generateMFASecret = (username, serviceName = 'Deepfake Detection') => {
  return speakeasy.generateSecret({
    name: `${serviceName} (${username})`,
    issuer: serviceName,
    length: 32
  });
};

const generateQRCode = async (secret, username, serviceName = 'Deepfake Detection') => {
  try {
    const otpauthUrl = speakeasy.otpauthURL({
      secret: secret,
      label: `${serviceName}:${username}`,
      issuer: serviceName,
      encoding: 'base32'
    });
    
    const qrCodeDataURL = await QRCode.toDataURL(otpauthUrl);
    return qrCodeDataURL;
  } catch (error) {
    throw new Error('Failed to generate QR code');
  }
};

const verifyMFAToken = (secret, token) => {
  return speakeasy.totp.verify({
    secret: secret,
    encoding: 'base32',
    token: token,
    window: 2 // Allow some time drift
  });
};

module.exports = {
  generateMFASecret,
  generateQRCode,
  verifyMFAToken
};