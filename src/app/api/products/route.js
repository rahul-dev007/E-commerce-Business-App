// src/app/api/products/route.js (সম্পূর্ণ এবং উন্নত সংস্করণ)

import { NextResponse } from 'next/server';
import dbConnect from '../../../lib/db';
import Product from '../../../models/Product';
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../lib/authOptions";

// GET: সব প্রোডাক্ট বা নির্দিষ্ট ইউজারের প্রোডাক্টের লিস্ট আনার জন্য
export async function GET(request) {
    try {
        await dbConnect();
        const session = await getServerSession(authOptions);
        const { searchParams } = new URL(request.url);
        
        // ইনপুট ভ্যালিডেশন এবং ডিফল্ট মান সেট করা
        const page = parseInt(searchParams.get('page')) || 1;
        const limit = parseInt(searchParams.get('limit')) || 8;
        const search = searchParams.get('search') || '';
        const scope = searchParams.get('scope'); // যেমন: 'me'
        
        if (page < 1 || limit < 1) {
            return NextResponse.json({ success: false, message: "Invalid pagination parameters." }, { status: 400 });
        }

        const skip = (page - 1) * limit;
        
        // কোয়েরি অবজেক্ট তৈরি করা
        let query = {};
        if (search) {
            query.name = { $regex: search, $options: 'i' };
        }

        // 'me' স্কোপের জন্য কোয়েরি ফিল্টার করা
        if (scope === 'me') {
            if (!session?.user?.id) {
                return NextResponse.json({ message: "Authentication required to view your products." }, { status: 401 });
            }
            query.createdBy = session.user.id; 
        }
        
        // একসাথে দুটি ডেটাবেস অপারেশন চালানো হচ্ছে (দক্ষতার জন্য)
        const [products, totalProducts] = await Promise.all([
            Product.find(query)
                .populate('createdBy', 'name image') // মালিকের নাম ও ছবি আনার জন্য
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(), // .lean() ব্যবহার করলে ডেটা দ্রুত আসে এবং virtuals কাজ করে না
            Product.countDocuments(query)
        ]);
        
        // .lean() ব্যবহার করলে toObject() বা virtuals সরাসরি কাজ করে না,
        // তবে Mongoose 5-এর পর থেকে lean() দিয়েও virtuals আনা যায় যদি স্কিমাতে সেট করা থাকে।
        // আপনার ক্ষেত্রে virtuals ঠিকমতো কাজ না করলে, উপরের .lean() লাইনটি মুছে দিতে পারেন।
        
        const totalPages = Math.ceil(totalProducts / limit);

        return NextResponse.json({
            success: true,
            data: {
                products: products, // productsWithVirtuals এর বদলে products
                pagination: { currentPage: page, totalPages, totalProducts, limit }
            }
        });

    } catch (error) {
        console.error("Error fetching products list:", error);
        return NextResponse.json({ success: false, message: "An error occurred while fetching products." }, { status: 500 });
    }
}

// POST: নতুন প্রোডাক্ট তৈরি করার জন্য
export async function POST(request) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user?.id) {
            return NextResponse.json({ success: false, message: "Unauthorized: Please log in." }, { status: 401 });
        }
        if (session.user.role !== 'admin' && session.user.role !== 'superadmin') {
            return NextResponse.json({ success: false, message: "Forbidden: You are not authorized to create products." }, { status: 403 });
        }

        await dbConnect();
        const body = await request.json();
        
        // শক্তিশালী ভ্যালিডেশন
        const { name, description, price, category, imageUrl } = body;
        if (!name || !description || !price || !category || !imageUrl) {
            return NextResponse.json({ success: false, message: "All fields (name, description, price, category, imageUrl) are required." }, { status: 400 });
        }
        if (typeof price !== 'number' || price <= 0) {
            return NextResponse.json({ success: false, message: "Price must be a positive number." }, { status: 400 });
        }

        // শুধুমাত্র প্রয়োজনীয় ফিল্ডগুলো নিয়ে নতুন প্রোডাক্ট তৈরি করা হচ্ছে
        const newProduct = await Product.create({
            name,
            description,
            price,
            category,
            imageUrl,
            createdBy: session.user.id 
        });

        return NextResponse.json(
            { success: true, message: "Product created successfully.", product: newProduct },
            { status: 201 }
        );
    } catch (error) {
        console.error("Error creating product:", error);
        // ভ্যালিডেশন एरর হলে আরও তথ্যপূর্ণ রেসপন্স দেওয়া
        if (error.name === 'ValidationError') {
            return NextResponse.json({ success: false, message: "Validation failed.", errors: error.errors }, { status: 400 });
        }
        return NextResponse.json(
            { success: false, message: "An error occurred while creating the product." },
            { status: 500 }
        );
    }
}