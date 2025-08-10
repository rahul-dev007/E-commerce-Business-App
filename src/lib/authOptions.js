// src/lib/authOptions.js (সম্পূর্ণ এবং নোটিফিকেশনসহ ফিক্সড সংস্করণ)

import GoogleProvider from "next-auth/providers/google";
import GitHubProvider from "next-auth/providers/github";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import dbConnect from "./db";
import User from "../models/User";
import Notification from "../models/Notification"; // ★★★ নোটিফিকেশন মডেল ইম্পোর্ট করা

export const authOptions = {
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        }),
        GitHubProvider({
            clientId: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
        }),
        CredentialsProvider({
            name: "credentials",
            credentials: { /* ... */ },
            async authorize(credentials) {
                if (!credentials?.email || !credentials?.password) return null;
                await dbConnect();
                const user = await User.findOne({ email: credentials.email });
                if (!user || !user.password) return null;
                const passwordsMatch = await bcrypt.compare(credentials.password, user.password);
                if (!passwordsMatch) return null;
                return user;
            },
        }),
    ],
    session: {
        strategy: "jwt",
    },
    callbacks: {
        async signIn({ user, account }) {
            // শুধুমাত্র সোশ্যাল লগইনের জন্য এই ব্লকটি কাজ করবে
            if (account.provider === "google" || account.provider === "github") {
                await dbConnect();
                try {
                    let existingUser = await User.findOne({ email: user.email });

                    if (!existingUser) {
                        const newUser = await User.create({ /* ... */ });
                        user.id = newUser._id.toString();

                        const superAdmin = await User.findOne({ role: 'superAdmin' }).select('_id').lean();
                        if (superAdmin) {
                            // ★★★★★ আসল সমাধান এখানে ★★★★★
                            await Notification.create({
                                userId: superAdmin._id, // recipient এর বদলে userId হবে
                                type: 'new_user',
                                message: `New user via ${account.provider}: ${newUser.name}`
                            });
                            console.log(`Notification sent for new social user: ${newUser.name}`);
                        }
                    }

                } catch (error) {
                    console.error("Social SignIn Callback Error:", error);
                    return false;
                }
            }
            return true; // লগইন চালিয়ে যাওয়ার অনুমতি
        },

        async jwt({ token, user, trigger, session }) {
            if (user) {
                token.id = user.id;
            }
            await dbConnect();
            const dbUser = await User.findById(token.id).lean();
            if (dbUser) {
                token.role = dbUser.role;
                token.name = dbUser.name;
                token.image = dbUser.image;
            }
            if (trigger === "update" && session) {
                token.name = session.user.name;
                token.image = session.user.image;
            }
            return token;
        },

        async session({ session, token }) {
            if (token && session.user) {
                session.user.id = token.id;
                session.user.role = token.role;
                session.user.name = token.name;
                session.user.email = token.email;
                session.user.image = token.image;
            }
            return session;
        },
    },
    pages: {
        signIn: "/login",
    },
    secret: process.env.NEXTAUTH_SECRET,
};