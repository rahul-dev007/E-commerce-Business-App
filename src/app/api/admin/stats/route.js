// src/app/api/admin/stats/route.js (সম্পূর্ণ এবং 'superadmin' রোল ফিক্সড সংস্করণ)

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../../lib/authOptions";
import dbConnect from "../../../../lib/db";
import User from "../../../../models/User";
import Product from "../../../../models/Product";
// Order মডেল যদি থাকে, তাহলে ইম্পোর্ট করুন
// import Order from "../../../../models/Order";

export async function GET(request) {
    try {
        const session = await getServerSession(authOptions);

        // ★★★ প্রধান সমাধান: রোল চেক করার সময় .toLowerCase() ব্যবহার করা ★★★
        // এটি "superadmin", "superAdmin", বা "SuperAdmin" সব কটিকেই গ্রহণ করবে
        const userRole = session?.user?.role?.toLowerCase();

        if (!session || (userRole !== 'admin' && userRole !== 'superadmin')) {
            console.log(`FORBIDDEN ACCESS: User ${session?.user?.email} with role '${session?.user?.role}' tried to access admin stats.`);
            return NextResponse.json({ message: "Forbidden: You do not have permission to access this resource." }, { status: 403 });
        }

        await dbConnect();
        const userId = session.user.id;
        
        // ডেমো সেলস ডেটা তৈরি করা
        const salesData = Array.from({ length: 7 }).map((_, i) => {
            const date = new Date();
            date.setDate(date.getDate() - i);
            return {
                name: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                sales: Math.floor(Math.random() * (5000 - 1000 + 1)) + 1000,
            };
        }).reverse(); // তারিখগুলোকে সঠিক ক্রমে সাজানো

        let stats = {};
        
        if (userRole === 'superadmin') {
            const [totalUsers, totalProducts, totalRevenue] = await Promise.all([
                User.countDocuments(),
                Product.countDocuments(),
                // ভবিষ্যতে Order মডেল থেকে আসল ডেটা আসবে
                Promise.resolve(12500) // ডেমো রেভিনিউ
            ]);
            stats = { totalUsers, totalProducts, totalRevenue, salesData };

        } else if (userRole === 'admin') {
            const [myTotalProducts, myTotalRevenue] = await Promise.all([
                 Product.countDocuments({ createdBy: userId }),
                 // ভবিষ্যতে Order মডেল থেকে আসল ডেটা আসবে
                 Promise.resolve(2350) // ডেমো রেভিনিউ
            ]);
            stats = { myTotalProducts, myTotalRevenue, salesData };
        }

        return NextResponse.json({ success: true, stats });

    } catch (error) {
        console.error("Error fetching admin stats:", error);
        return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
    }
}