// src/app/api/products/[id]/route.js (সম্পূর্ণ এবং params ফিক্সড সংস্করণ)

import { NextResponse } from 'next/server';
import dbConnect from '../../../../lib/db';
import Product from '../../../../models/Product';
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../../lib/authOptions";

// ===================================
// ===== GET: একটি নির্দিষ্ট প্রোডাক্ট পাওয়ার জন্য =====
// ===================================
export async function GET(request, context) { // ★★★ পরিবর্তন এখানে ★★★
    const { params } = context; // ★★★ পরিবর্তন এখানে ★★★
    const { id } = params;

    if (!id) {
        return NextResponse.json({ success: false, message: "Product ID is missing." }, { status: 400 });
    }

    try {
        await dbConnect();
        // ★★★ উন্নতি: findByIdAndUpdate এর বদলে findById ব্যবহার করা হচ্ছে, কারণ GET রুটের দায়িত্ব ডেটা পরিবর্তন করা নয় ★★★
        const product = await Product.findById(id)
            .populate('createdBy', 'name image')
            .populate('comments.user', 'name image');

        if (!product) {
            return NextResponse.json({ success: false, message: "Product not found." }, { status: 404 });
        }
        
        // ভিউ কাউন্ট বাড়ানোর জন্য আলাদাভাবে আপডেট করা হচ্ছে
        product.views += 1;
        await product.save();

        const relatedProducts = await Product.find({ category: product.category, _id: { $ne: product._id } })
            .limit(4)
            .lean({ virtuals: true }); // lean() ব্যবহার করলে পারফরম্যান্স ভালো হয়
            
        // toObject() ব্যবহার করে virtuals যোগ করা হচ্ছে
        return NextResponse.json({ success: true, data: { product: product.toObject({ virtuals: true }), relatedProducts } });
    } catch (error) {
        console.error("Get Product by ID Error:", error);
        if (error.kind === 'ObjectId') {
            return NextResponse.json({ success: false, message: "Invalid Product ID." }, { status: 400 });
        }
        return NextResponse.json({ success: false, message: "Server error." }, { status: 500 });
    }
}

// ==========================================================
// ===== PATCH: প্রোডাক্ট আপডেট করার জন্য =====
// ==========================================================
export async function PATCH(request, context) { // ★★★ পরিবর্তন এখানে ★★★
    const { params } = context; // ★★★ পরিবর্তন এখানে ★★★
    const { id } = params;
    if (!id) {
        return NextResponse.json({ success: false, message: "Product ID is missing." }, { status: 400 });
    }

    try {
        const session = await getServerSession(authOptions);
        if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

        await dbConnect();
        const body = await request.json();

        const productToUpdate = await Product.findById(id);
        if (!productToUpdate) {
            return NextResponse.json({ message: "Product not found" }, { status: 404 });
        }

        const isOwner = productToUpdate.createdBy.toString() === session.user.id;
        const isSuperAdmin = session.user.role?.toLowerCase() === 'superadmin';

        if (!isOwner && !isSuperAdmin) {
            return NextResponse.json({ message: "You are not authorized to edit this product." }, { status: 403 });
        }

        const updatedProduct = await Product.findByIdAndUpdate(id, body, {
            new: true,
            runValidators: true,
        });

        return NextResponse.json({ success: true, message: "Product updated successfully.", data: updatedProduct });
    } catch (error) {
        console.error("Error updating product:", error);
        return NextResponse.json({ success: false, message: "Failed to update product." }, { status: 500 });
    }
}

// ===========================================================
// ===== DELETE: প্রোডাক্ট ডিলিট করার জন্য =====
// ===========================================================
export async function DELETE(request, context) { // ★★★ পরিবর্তন এখানে ★★★
    const { params } = context; // ★★★ পরিবর্তন এখানে ★★★
    const { id } = params;
    if (!id) {
        return NextResponse.json({ success: false, message: "Product ID is missing." }, { status: 400 });
    }

    try {
        const session = await getServerSession(authOptions);
        if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

        await dbConnect();

        const productToDelete = await Product.findById(id);
        if (!productToDelete) {
            return NextResponse.json({ message: "Product not found." }, { status: 404 });
        }

        const isOwner = productToDelete.createdBy.toString() === session.user.id;
        const isSuperAdmin = session.user.role?.toLowerCase() === 'superadmin';

        if (!isOwner && !isSuperAdmin) {
            return NextResponse.json({ message: "Forbidden: You are not authorized to delete this product." }, { status: 403 });
        }
        
        await Product.findByIdAndDelete(id);

        return NextResponse.json({ success: true, message: "Product deleted successfully." });
    } catch (error) {
        console.error("Error deleting product:", error);
        return NextResponse.json({ success: false, message: "Failed to delete product." }, { status: 500 });
    }
}