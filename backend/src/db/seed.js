require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool, initDatabase } = require('../config/db');

async function seed() {
  try {
    await initDatabase();
    console.log('Seeding Smart Clinic database...');

    const adminPass = await bcrypt.hash('Admin@123', 10);
    const docPass = await bcrypt.hash('Doctor@123', 10);
    const patPass = await bcrypt.hash('Patient@123', 10);

    // 1. Admin User
    await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, 'admin', '+201000000001')
       ON CONFLICT (email) DO NOTHING`,
      ['Clinic Administrator', 'admin@smartclinic.com', adminPass]
    );

    // 2. Doctors
    const doctorSeeds = [
      {
        name: 'Dr. Sarah Mahmoud',
        email: 'dr.sarah@smartclinic.com',
        phone: '+201000000010',
        specialty: 'Cardiology',
        bio: 'Senior Consultant Cardiologist specializing in preventive heart care and echocardiography.',
        fee: 450,
        exp: 12,
        rating: 4.9,
      },
      {
        name: 'Dr. Omar Khaled',
        email: 'dr.omar@smartclinic.com',
        phone: '+201000000011',
        specialty: 'Dermatology',
        bio: 'Board-certified Dermatologist focused on clinical skin treatments and laser therapy.',
        fee: 350,
        exp: 8,
        rating: 4.8,
      },
      {
        name: 'Dr. Nadia Hassan',
        email: 'dr.nadia@smartclinic.com',
        phone: '+201000000012',
        specialty: 'Pediatrics',
        bio: 'Compassionate Pediatrician with expertise in child nutrition, immunization, and growth monitoring.',
        fee: 300,
        exp: 10,
        rating: 4.9,
      },
    ];

    const doctorIds = [];
    for (const d of doctorSeeds) {
      const userRes = await pool.query(
        `INSERT INTO users (full_name, email, password_hash, role, phone)
         VALUES ($1, $2, $3, 'doctor', $4)
         ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [d.name, d.email, docPass, d.phone]
      );
      const userId = userRes.rows[0].id;
      const docRes = await pool.query(
        `INSERT INTO doctors (user_id, specialty, bio, consultation_fee, experience_years, rating)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO UPDATE SET specialty = EXCLUDED.specialty
         RETURNING id`,
        [userId, d.specialty, d.bio, d.fee, d.exp, d.rating]
      );
      doctorIds.push(docRes.rows[0].id);
    }

    // 3. Doctor Schedules
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];
    for (const docId of doctorIds) {
      for (const day of days) {
        await pool.query(
          `INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_duration_mins, is_available)
           VALUES ($1, $2, '09:00', '17:00', 30, TRUE)
           ON CONFLICT (doctor_id, day_of_week) DO NOTHING`,
          [docId, day]
        );
      }
    }

    // 4. Patients
    const patientSeeds = [
      {
        name: 'Ahmed Ayman',
        email: 'ahmed.patient@smartclinic.com',
        phone: '+201000000020',
        dob: '2003-05-14',
        gender: 'Male',
        blood: 'O+',
        allergies: 'Penicillin',
      },
      {
        name: 'Mariam Adel',
        email: 'mariam.patient@smartclinic.com',
        phone: '+201000000021',
        dob: '1998-09-22',
        gender: 'Female',
        blood: 'A+',
        allergies: 'None',
      },
    ];

    const patientIds = [];
    for (const p of patientSeeds) {
      const userRes = await pool.query(
        `INSERT INTO users (full_name, email, password_hash, role, phone)
         VALUES ($1, $2, $3, 'patient', $4)
         ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [p.name, p.email, patPass, p.phone]
      );
      const userId = userRes.rows[0].id;
      const patRes = await pool.query(
        `INSERT INTO patients (user_id, date_of_birth, gender, blood_type, allergies, emergency_contact)
         VALUES ($1, $2, $3, $4, $5, '+201111111111')
         ON CONFLICT (user_id) DO UPDATE SET blood_type = EXCLUDED.blood_type
         RETURNING id`,
        [userId, p.dob, p.gender, p.blood, p.allergies]
      );
      patientIds.push(patRes.rows[0].id);
    }

    // 5. Appointments & Medical Records
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    const fmt = (d) => d.toISOString().split('T')[0];

    const completedAppt = await pool.query(
      `INSERT INTO appointments (patient_id, doctor_id, appointment_date, time_slot, status, reason)
       VALUES ($1, $2, $3, '10:00', 'completed', 'Routine cardiovascular checkup and ECG')
       ON CONFLICT (doctor_id, appointment_date, time_slot) DO UPDATE SET status = 'completed'
       RETURNING id`,
      [patientIds[0], doctorIds[0], fmt(yesterday)]
    );

    await pool.query(
      `INSERT INTO appointments (patient_id, doctor_id, appointment_date, time_slot, status, reason)
       VALUES ($1, $2, $3, '11:30', 'confirmed', 'Follow-up skin rash consultation')
       ON CONFLICT (doctor_id, appointment_date, time_slot) DO NOTHING`,
      [patientIds[0], doctorIds[1], fmt(tomorrow)]
    );

    await pool.query(
      `INSERT INTO appointments (patient_id, doctor_id, appointment_date, time_slot, status, reason)
       VALUES ($1, $2, $3, '13:00', 'pending', 'Seasonal allergy evaluation')
       ON CONFLICT (doctor_id, appointment_date, time_slot) DO NOTHING`,
      [patientIds[1], doctorIds[2], fmt(tomorrow)]
    );

    if (completedAppt.rows[0]) {
      await pool.query(
        `INSERT INTO medical_records (appointment_id, doctor_id, patient_id, diagnosis, prescription, notes, follow_up_date)
         VALUES ($1, $2, $3, 'Normal Sinus Rhythm - Mild Vitamin D Deficiency', 'Vitamin D3 5000 IU once daily for 8 weeks', 'Maintain hydration and regular cardio exercise.', $4)
         ON CONFLICT (appointment_id) DO NOTHING`,
        [completedAppt.rows[0].id, doctorIds[0], patientIds[0], fmt(tomorrow)]
      );
    }

    console.log('Seed completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seed();
