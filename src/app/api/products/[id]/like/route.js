// src/app/api/products/[id]/like/route.js (params এরর এর চূড়ান্ত সমাধান)

import { NextResponse } from 'next/server';
import dbConnect from '../../../../../lib/db';
import Product from '../../../../../models/Product';
import Notification from '../../../../../models/Notification';
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../../../lib/authOptions";

export async function POST(request, context) { // ★★★ পরিবর্তন এখানে ★★★
    const { params } = context;               // ★★★ পরিবর্তন এখানে ★★★
    const { id: productId } = params;
    
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
        return NextResponse.json({ message: "Authentication required" }, { status: 401 });
    }
    const userId = session.user.id;

    if (!productId) {
        return NextResponse.json({ success: false, message: "Product ID is missing." }, { status: 400 });
    }
    
    try {
        await dbConnect();
        const product = await Product.findById(productId).populate('createdBy', 'name');
        if (!product) {
            return NextResponse.json({ message: "Product not found." }, { status: 404 });
        }

        const userIndex = product.likes.indexOf(userId);
        
        if (userIndex === -1) {
            product.likes.push(userId);
            if (product.createdBy._id.toString() !== userId) {
                await Notification.create({
                    userId: product.createdBy._id,
                    type: 'like',
                    message: `${session.user.name} liked your product: ${product.name}`,
                    link: `/products/${productId}`
                });
            }
        } else {
            product.likes.splice(userIndex, 1);
        }
        
        await product.save();
        return NextResponse.json({ success: true, message: "Like status updated.", likesCount: product.likes.length });

    } catch (error) {
        console.error("Like API Error:", error);
        return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
    }
}