// src/app/api/notifications/route.js (StrictPopulateError সমস্যার সমাধান)

import { NextResponse } from 'next/server';
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../lib/authOptions";
import dbConnect from '../../../lib/db';
import Notification from '../../../models/Notification';
import User from '../../../models/User';

export async function GET(request) {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
        return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    try {
        await dbConnect();

        // ★★★ সমাধান: .populate() লাইনগুলো সরানো হয়েছে ★★★
        const notificationsQuery = Notification.find({ userId: session.user.id })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean(); // .lean() কোড দ্রুত চালায়

        const unreadCountQuery = Notification.countDocuments({ userId: session.user.id, read: false });

        const [notifications, unreadCount] = await Promise.all([
            notificationsQuery,
            unreadCountQuery
        ]);

        // এখন সব নোটিফিকেশন একই রকম দেখাবে, কারণ আমাদের কাছে sender বা product এর তথ্য নেই।
        // UI তে আপনি শুধু message এবং type দেখাতে পারবেন।
        return NextResponse.json({
            success: true,
            notifications: notifications,
            unreadCount
        });

    } catch (error) {
        console.error("Error fetching notifications:", error);
        return NextResponse.json({ success: false, message: "Failed to fetch notifications." }, { status: 500 });
    }
}

// POST মেথডটি আগের মতোই ঠিক আছে
export async function POST(request) {
     try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.id) {
            return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
        }
        await dbConnect();
        await Notification.updateMany({ userId: session.user.id, read: false }, { $set: { read: true } });
        return NextResponse.json({ success: true, message: "All notifications marked as read." });
    } catch (error) {
        console.error("Error marking notifications as read:", error);
        return NextResponse.json({ success: false, message: "Failed to mark as read." }, { status: 500 });
    }
}