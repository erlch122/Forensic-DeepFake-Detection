const nodemailer = require('nodemailer');

// Create transporter using Gmail SMTP (free)
const createTransporter = () => {
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS // Use App Password, not regular password
    }
  });
};

const sendEmail = async ({ to, subject, text, html }) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to,
      subject,
      text,
      html
    };

    const result = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully:', result.messageId);
    return result;
  } catch (error) {
    console.error('Email sending failed:', error);
    throw error;
  }
};

const sendPasswordResetEmail = async (email, resetToken, username) => {
  const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
  
  const html = `
    <h2>Password Reset Request</h2>
    <p>Hello ${username},</p>
    <p>You requested a password reset for your Deepfake Detection account.</p>
    <p>Click the link below to reset your password:</p>
    <a href="${resetUrl}" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Reset Password</a>
    <p>This link will expire in 1 hour.</p>
    <p>If you didn't request this reset, please ignore this email.</p>
  `;
  
  const text = `
    Hello ${username},
    
    You requested a password reset for your Deepfake Detection account.
    
    Reset your password here: ${resetUrl}
    
    This link will expire in 1 hour.
    
    If you didn't request this reset, please ignore this email.
  `;

  return sendEmail({
    to: email,
    subject: 'Password Reset Request - Deepfake Detection',
    text,
    html
  });
};

// Test email function for debugging
const sendTestEmail = async (email) => {
  return sendEmail({
    to: email,
    subject: 'Test Email - Deepfake Detection System',
    text: 'This is a test email to verify your email configuration is working.',
    html: '<h1>Test Email</h1><p>This is a test email to verify your email configuration is working.</p>'
  });
};

module.exports = {
  sendEmail,
  sendPasswordResetEmail,
  sendTestEmail
};