// src/models/Notification.js (আধুনিক এবং ফ্লেক্সিবল সংস্করণ)

import mongoose, { Schema, models } from 'mongoose';

const notificationSchema = new Schema({
    // এই নোটিফিকেশনটি কোন ইউজার দেখবেন
    userId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    // নোটিফিকেশনের ধরন ('new_user', 'like', 'comment', 'new_order' ইত্যাদি)
    type: {
        type: String,
        enum: ['new_user', 'like', 'comment', 'new_order'], // ★★★ পরিবর্তন: নতুন টাইপ যোগ করা হয়েছে
        required: true
    },
    // নোটিফিকেশনের মূল বার্তা
    message: {
        type: String,
        required: true
    },
    // নোটিফিকেশনে ক্লিক করলে কোথায় যাবে (অপশনাল)
    link: {
        type: String,
    },
    // নোটিফিকেশনটি পড়া হয়েছে কিনা
    read: {
        type: Boolean,
        default: false
    },
}, { timestamps: true });

// ইনডেক্স যোগ করলে ডেটাবেস দ্রুত নোটিফিকেশন খুঁজে পাবে
notificationSchema.index({ userId: 1, read: 1 }); 

const Notification = models.Notification || mongoose.model('Notification', notificationSchema);

export default Notification;