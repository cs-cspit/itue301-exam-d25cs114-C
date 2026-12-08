require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    await Doctor.deleteMany({});
    const doctorData = [
      {
        name: 'Dr. Aarav Mehta',
        specialization: 'Cardiology',
        consultationFee: 800,
        isAvailable: true,
        email: 'aarav.mehta@medislot.com',
        phone: '9876543211',
      },
      {
        name: 'Dr. Priya Sharma',
        specialization: 'Dermatology',
        consultationFee: 500,
        isAvailable: true,
        email: 'priya.sharma@medislot.com',
        phone: '9876543212',
      },
      {
        name: 'Dr. Rohan Patel',
        specialization: 'Orthopedics',
        consultationFee: 600,
        isAvailable: true,
        email: 'rohan.patel@medislot.com',
        phone: '9876543213',
      },
      {
        name: 'Dr. Neha Verma',
        specialization: 'Pediatrics',
        consultationFee: 450,
        isAvailable: false,
        email: 'neha.verma@medislot.com',
        phone: '9876543214',
      },
    ];

    const doctors = await Doctor.insertMany(
      doctorData.map(({ name, specialization, consultationFee, isAvailable }) => ({
        name,
        specialization,
        consultationFee,
        isAvailable,
      }))
    );
    console.log(`Seeded ${doctors.length} doctors.`);

    const hashedPassword = await bcrypt.hash('password123', 10);

    // Create individual User login for each seeded doctor
    for (const doc of doctorData) {
      await User.findOneAndUpdate(
        { email: doc.email },
        {
          name: doc.name,
          email: doc.email,
          password: hashedPassword,
          phone: doc.phone,
          role: 'doctor',
        },
        { upsert: true, new: true }
      );
    }

    // Admin login
    await User.findOneAndUpdate(
      { email: 'admin@medislot.com' },
      {
        name: 'Clinic Admin',
        email: 'admin@medislot.com',
        password: hashedPassword,
        phone: '9876543200',
        role: 'admin',
      },
      { upsert: true, new: true }
    );

    // Sample patient login
    await User.findOneAndUpdate(
      { email: 'patient@medislot.com' },
      {
        name: 'Riya Desai',
        email: 'patient@medislot.com',
        password: hashedPassword,
        phone: '9123456789',
        role: 'patient',
      },
      { upsert: true, new: true }
    );

    console.log('Seeded accounts (all with password: password123):');
    console.log('  Doctors:');
    doctorData.forEach((d) => console.log(`    - ${d.name}: ${d.email}`));
    console.log('  Admin:   admin@medislot.com');
    console.log('  Patient: patient@medislot.com');

    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seed();
