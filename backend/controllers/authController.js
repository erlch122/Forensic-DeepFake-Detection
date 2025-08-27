const crypto = require('crypto');
const { User } = require('../models');
const { generateTokens, verifyRefreshToken } = require('../utils/jwt');
const { generateMFASecret, generateQRCode, verifyMFAToken } = require('../utils/mfa');
const { sendPasswordResetEmail } = require('../utils/email');

class AuthController {
  async register(req, res) {
    try {
      const { username, email, password } = req.body;

      // Check if user exists
      const existingUser = await User.findOne({
        where: {
          [require('sequelize').Op.or]: [{ email }, { username }]
        }
      });

      if (existingUser) {
        return res.status(400).json({
          error: existingUser.email === email ? 'Email already registered' : 'Username already taken'
        });
      }

      // Create user
      const user = await User.create({ username, email, password });
      
      // Generate tokens
      const { accessToken, refreshToken } = generateTokens(user.id);
      user.refreshToken = refreshToken;
      await user.save();

      res.status(201).json({
        message: 'User registered successfully',
        user: user.toJSON(),
        accessToken,
        refreshToken
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ error: 'Registration failed' });
    }
  }

  async login(req, res) {
    try {
      const { identifier, password, mfaToken } = req.body;

      // Find user
      const user = await User.findOne({
        where: {
          [require('sequelize').Op.or]: [
            { email: identifier },
            { username: identifier }
          ]
        }
      });

      if (!user || !(await user.validatePassword(password))) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Check MFA
      if (user.mfaEnabled) {
        if (!mfaToken) {
          return res.status(200).json({ 
            requiresMFA: true,
            message: 'MFA token required'
          });
        }

        if (!verifyMFAToken(user.mfaSecret, mfaToken)) {
          return res.status(401).json({ error: 'Invalid MFA token' });
        }
      }

      // Generate tokens
      const { accessToken, refreshToken } = generateTokens(user.id);
      user.refreshToken = refreshToken;
      user.lastLogin = new Date();
      await user.save();

      res.json({
        message: 'Login successful',
        user: user.toJSON(),
        accessToken,
        refreshToken
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  }

  async refresh(req, res) {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(401).json({ error: 'Refresh token required' });
      }

      const decoded = verifyRefreshToken(refreshToken);
      const user = await User.findByPk(decoded.userId);

      if (!user || user.refreshToken !== refreshToken) {
        return res.status(401).json({ error: 'Invalid refresh token' });
      }

      const tokens = generateTokens(user.id);
      user.refreshToken = tokens.refreshToken;
      await user.save();

      res.json(tokens);
    } catch (error) {
      res.status(401).json({ error: 'Invalid refresh token' });
    }
  }

  async logout(req, res) {
    try {
      req.user.refreshToken = null;
      await req.user.save();
      res.json({ message: 'Logged out successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Logout failed' });
    }
  }

  async forgotPassword(req, res) {
    try {
      const { email } = req.body;
      const user = await User.findOne({ where: { email } });

      if (!user) {
        return res.json({ message: 'If the email exists, a reset link has been sent' });
      }

      const resetToken = crypto.randomBytes(32).toString('hex');
      user.resetPasswordToken = resetToken;
      user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
      await user.save();

      await sendPasswordResetEmail(email, resetToken, user.username);
      res.json({ message: 'If the email exists, a reset link has been sent' });
    } catch (error) {
      console.error('Password reset request error:', error);
      res.status(500).json({ error: 'Password reset request failed' });
    }
  }

  async resetPassword(req, res) {
    try {
      const { token, password } = req.body;

      const user = await User.findOne({
        where: {
          resetPasswordToken: token,
          resetPasswordExpires: { [require('sequelize').Op.gt]: new Date() }
        }
      });

      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired reset token' });
      }

      user.password = password;
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      user.refreshToken = null;
      await user.save();

      res.json({ message: 'Password reset successful' });
    } catch (error) {
      res.status(500).json({ error: 'Password reset failed' });
    }
  }

  async setupMFA(req, res) {
    try {
      if (req.user.mfaEnabled) {
        return res.status(400).json({ error: 'MFA already enabled' });
      }

      const secret = generateMFASecret(req.user.username);
      const qrCode = await generateQRCode(secret.base32, req.user.username);

      req.user.mfaSecret = secret.base32;
      await req.user.save();

      res.json({ qrCode, secret: secret.base32 });
    } catch (error) {
      res.status(500).json({ error: 'MFA setup failed' });
    }
  }

  async verifyMFA(req, res) {
    try {
      const { token } = req.body;

      if (!req.user.mfaSecret) {
        return res.status(400).json({ error: 'MFA not set up' });
      }

      if (!verifyMFAToken(req.user.mfaSecret, token)) {
        return res.status(400).json({ error: 'Invalid MFA token' });
      }

      req.user.mfaEnabled = true;
      await req.user.save();

      res.json({ message: 'MFA enabled successfully' });
    } catch (error) {
      res.status(500).json({ error: 'MFA verification failed' });
    }
  }

  async disableMFA(req, res) {
    try {
      const { password } = req.body;

      if (!(await req.user.validatePassword(password))) {
        return res.status(401).json({ error: 'Invalid password' });
      }

      req.user.mfaEnabled = false;
      req.user.mfaSecret = null;
      await req.user.save();

      res.json({ message: 'MFA disabled successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to disable MFA' });
    }
  }

  async getProfile(req, res) {
    res.json({
      user: req.user.toJSON(),
      mfaEnabled: req.user.mfaEnabled
    });
  }

  // Google OAuth callback
  async googleCallback(req, res) {
    try {
      const { accessToken, refreshToken } = generateTokens(req.user.id);
      
      req.user.refreshToken = refreshToken;
      req.user.lastLogin = new Date();
      await req.user.save();

      const redirectUrl = `${process.env.FRONTEND_URL}/auth/success?token=${accessToken}&refresh=${refreshToken}`;
      res.redirect(redirectUrl);
    } catch (error) {
      res.redirect(`${process.env.FRONTEND_URL}/auth/error`);
    }
  }
}

module.exports = new AuthController();