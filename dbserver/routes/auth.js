const express = require('express');
const bcrypt = require('bcryptjs');
const Company = require('../models/Company');
const router = express.Router();

// Route to handle sign-up
router.post('/signup', async (req, res) => {
  const { companyName, email, username, password } = req.body;

  try {
    // Check if the company already exists
    const existingCompany = await Company.findOne({ email });
    if (existingCompany) {
      return res.status(400).json({ message: 'Company already exists' });
    }

    // Hash the password before saving
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create a new company
    const newCompany = new Company({
      companyName,
      email,
      username,
      password: hashedPassword
    });

    // Save the company to MongoDB
    await newCompany.save();

    res.status(201).json({ message: 'Sign-up successful!' });
  } catch (err) {
    res.status(500).json({ message: 'Error during sign-up', error: err.message });
  }
});

module.exports = router;
