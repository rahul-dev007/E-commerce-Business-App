
// Next.js API route for user registration
// src/app/api/register/route.js

import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import dbConnect from '../../../lib/db';
import User from '../../../models/User';
import Notification from '../../../models/Notification';

export async function POST(req) {
  let newUser;

  try {
    await dbConnect();
    const { name, email, password } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json({ message: "All fields are required." }, { status: 400 });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return NextResponse.json({ message: "User already exists." }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    newUser = await User.create({ name, email, password: hashedPassword, role: 'user' });
    console.log("New user created:", newUser.name);

  } catch (error) {
    console.error("USER_CREATION_ERROR:", error);
    return NextResponse.json({ message: "Error during user registration." }, { status: 500 });
  }

  try {
    console.log("Searching for superadmin user...");
    // ★★★ চূড়ান্ত সমাধান: role ফিল্ডকে case-insensitive করা হয়েছে কোয়েরিতেই ★★★
    const superAdmin = await User.findOne({ role: { $regex: /^superadmin$/i } }).select('_id').lean();
    
    if (superAdmin) {
      console.log("Super admin FOUND:", superAdmin);
      await Notification.create({
        userId: superAdmin._id,
        type: 'new_user',
        message: `New user registered: ${newUser.name}`,
        // ★★★ নতুন: নোটিফিকেশনে লিংক যোগ করা হয়েছে ★★★
        link: '/admin/users' 
      });
      console.log("SUCCESS: Notification created.");
    } else {
      console.log("WARNING: Super admin was NOT found in the database.");
    }
  } catch (notificationError) {
    console.error('NOTIFICATION_CREATION_ERROR:', notificationError);
  }

  return NextResponse.json({ message: "User registered successfully." }, { status: 201 });
}