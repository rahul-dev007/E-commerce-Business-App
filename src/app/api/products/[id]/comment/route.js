// src/app/api/products/[id]/comment/route.js (সম্পূর্ণ এবং ফিক্সড সংস্করণ)

import { NextResponse } from 'next/server';
import dbConnect from '../../../../../lib/db';
import Product from '../../../../../models/Product';
import Notification from '../../../../../models/Notification';
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../../../lib/authOptions";

export async function POST(request, { params }) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    
    const { id: productId } = params;
    const userId = session.user.id;
    
    try {
        const { text } = await request.json();
        if (!text || text.trim() === '') {
            return NextResponse.json({ message: "Comment text cannot be empty." }, { status: 400 });
        }

        await dbConnect();
        
        const comment = {
            text,
            user: userId,
            createdAt: new Date(),
        };

        const updatedProduct = await Product.findByIdAndUpdate(
            productId,
            { $push: { comments: { $each: [comment], $position: 0 } } },
            { new: true }
        ).populate('comments.user', 'name image');

        if (!updatedProduct) {
            return NextResponse.json({ success: false, message: "Product not found" }, { status: 404 });
        }

        // ★★★ নোটিফিকেশন তৈরির সঠিক এবং নতুন লজিক ★★★
        // যদি ইউজার নিজের প্রোডাক্টে কমেন্ট না করে
        if (updatedProduct.createdBy.toString() !== userId) {
            await Notification.create({
                userId: updatedProduct.createdBy, // নোটিফিকেশনটি প্রোডাক্টের মালিকের জন্য
                type: 'comment',
                message: `${session.user.name} commented on your product: "${text.substring(0, 20)}..."`,
                link: `/products/${productId}`
            });
        }

        return NextResponse.json({
            success: true,
            message: "Comment added successfully.",
            comments: updatedProduct.comments
        });

    } catch (error) {
        console.error("Error adding comment:", error);
        return NextResponse.json({ message: "Failed to add comment.", error: error.message }, { status: 500 });
    }
}