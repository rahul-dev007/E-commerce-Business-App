// ShopProductCard.js (সম্পূর্ণ এবং ফিক্সড সংস্করণ)

'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { ShoppingCart, Heart, MessageSquare, Star } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { cartActions } from '../store/cartSlice'; // ★★ আপনার store এর সঠিক পাথ দিন ★★
import { useLikeProductMutation } from '../store/api/apiSlice'; // ★★ আপনার apiSlice এর সঠিক পাথ দিন ★★
import { useSession } from 'next-auth/react';
import toast from 'react-hot-toast';

// রেটিং স্টার কম্পোনেন্ট (এটি অপরিবর্তিত)
function RatingStars({ rating = 0, numReviews = 0 }) {
    const validRating = Number(rating) || 0;
    const fullStars = Math.floor(validRating);
    const halfStar = validRating % 1 >= 0.5;
    const emptyStars = Math.max(0, 5 - fullStars - (halfStar ? 1 : 0));

    return (
        <div className="flex items-center gap-1" title={`${validRating.toFixed(1)} out of 5 stars`}>
            {[...Array(fullStars)].map((_, i) => <Star key={`full-${i}`} size={16} className="text-yellow-400 fill-current" />)}
            {halfStar && <Star key={`half-${i}`} size={16} className="text-yellow-400" />}
            {[...Array(emptyStars)].map((_, i) => <Star key={`empty-${i}`} size={16} className="text-gray-300 dark:text-gray-600" />)}
            {numReviews > 0 && <span className="ml-1 text-xs text-gray-500">({numReviews})</span>}
        </div>
    );
}

export default function ShopProductCard({ product }) {
    const { data: session } = useSession();
    const dispatch = useDispatch();
    const router = useRouter();
    const [likeProduct, { isLoading: isLiking }] = useLikeProductMutation();

    // ★★★ প্রধান সমাধান: Optimistic UI আপডেটের জন্য স্টেট ★★★
    const [optimisticLikes, setOptimisticLikes] = useState(product?.likes?.length ?? 0);
    const [isLiked, setIsLiked] = useState(false);

    // সেশন বা প্রোডাক্ট পরিবর্তন হলে isLiked স্টেট আপডেট করা
    useEffect(() => {
        if (session && product?.likes) {
            setIsLiked(product.likes.includes(session.user.id));
        } else {
            setIsLiked(false);
        }
    }, [session, product?.likes]);
    
    // প্রোডাক্ট না থাকলে কিছুই রেন্ডার করা হবে না
    if (!product) return null;

    // কোনো অ্যাকশন (লাইক, কমেন্ট, কার্ট) এর আগে লগইন চেক করা
    const handleActionClick = (e, action) => {
        e.stopPropagation();
        e.preventDefault();
        if (!session) {
            toast.error("Please log in to perform this action.");
            router.push('/login');
            return;
        }
        action();
    };

    // লাইক হ্যান্ডলার (Optimistic Update সহ)
    const handleLike = async () => {
        const previouslyLiked = isLiked;
        // UI তে সাথে সাথে পরিবর্তন দেখানো
        setIsLiked(!previouslyLiked);
        setOptimisticLikes(prev => previouslyLiked ? prev - 1 : prev + 1);

        try {
            await likeProduct(product._id).unwrap();
        } catch (err) {
            // যদি এপিআই কল ব্যর্থ হয়, তাহলে UI আগের অবস্থায় ফিরিয়ে আনা
            toast.error("Failed to update like status");
            setIsLiked(previouslyLiked);
            setOptimisticLikes(prev => previouslyLiked ? prev + 1 : prev - 1);
        }
    };

    const handleAddToCart = () => {
        dispatch(cartActions.addItem(product));
        toast.success("Added to cart");
    };

    const handleCommentClick = () => {
        router.push(`/products/${product._id}#comments`);
    };

    // ★★★ সমাধান: product.likes এবং product.comments থেকে সরাসরি length নেওয়া হচ্ছে ★★★
    const likesCount = optimisticLikes;
    const commentsCount = product.comments?.length ?? 0;

    return (
        <Link
            href={`/products/${product._id}`}
            className="group relative flex flex-col bg-white dark:bg-gray-800 rounded-2xl overflow-hidden shadow-lg transition-all duration-300 ease-in-out hover:shadow-2xl hover:-translate-y-2"
        >
            {/* Product Image */}
            <div className="relative w-full overflow-hidden aspect-[4/3]">
                <Image
                    src={product.imageUrl || '/placeholder-image.png'}
                    alt={product.name}
                    fill
                    className="object-cover transition-transform duration-500 ease-in-out group-hover:scale-110"
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    priority={true} // প্রথম দিকের ইমেজগুলো দ্রুত লোড করার জন্য
                />
            </div>

            {/* Hover Icons */}
            <div className="absolute top-4 right-4 flex flex-col items-center gap-3 transition-opacity duration-300 opacity-0 group-hover:opacity-100">
                <button onClick={(e) => handleActionClick(e, handleLike)} disabled={isLiking} className="p-3 bg-white/80 dark:bg-gray-900/70 rounded-full shadow-md backdrop-blur-sm hover:bg-white dark:hover:bg-gray-900" title={isLiked ? "Unlike" : "Like"}>
                    <Heart size={20} className={isLiked ? "text-red-500 fill-current" : "text-gray-600 dark:text-gray-300"} />
                </button>
                <button onClick={(e) => handleActionClick(e, handleCommentClick)} className="p-3 bg-white/80 dark:bg-gray-900/70 rounded-full shadow-md backdrop-blur-sm hover:bg-white dark:hover:bg-gray-900" title="Comment">
                    <MessageSquare size={20} className="text-gray-600 dark:text-gray-300" />
                </button>
                <button onClick={(e) => handleActionClick(e, handleAddToCart)} className="p-3 bg-white/80 dark:bg-gray-900/70 rounded-full shadow-md backdrop-blur-sm hover:bg-white dark:hover:bg-gray-900" title="Add to Cart">
                    <ShoppingCart size={20} className="text-gray-600 dark:text-gray-300" />
                </button>
            </div>

            {/* Product Details */}
            <div className="p-4 flex-grow flex flex-col">
                <p className="text-sm text-gray-500 dark:text-gray-400 capitalize">{product.category}</p>
                <h3 className="font-bold text-gray-900 dark:text-white truncate text-lg mt-1">
                    {product.name}
                </h3>

                {/* রেটিং + মোট লাইক + মোট কমেন্ট */}
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
                    {product.numReviews > 0 ? (
                        <RatingStars rating={product.rating} numReviews={product.numReviews} />
                    ) : (
                        <span className="text-xs text-gray-400 italic">No reviews yet</span>
                    )}

                    <div className="flex items-center gap-1.5" title={`${likesCount} Likes`}>
                        <Heart size={14} className={isLiked ? "text-red-500" : "text-gray-400"} />
                        <span className="text-xs">{likesCount}</span>
                    </div>

                    <div className="flex items-center gap-1.5" title={`${commentsCount} Comments`}>
                        <MessageSquare size={14} className="text-blue-500" />
                        <span className="text-xs">{commentsCount}</span>
                    </div>
                </div>

                <div className="flex-grow"></div>

                {/* Price + Add Button */}
                <div className="mt-4 flex justify-between items-center">
                    <p className="font-semibold text-indigo-600 dark:text-indigo-400 text-xl">
                        ${product.price ? product.price.toFixed(2) : '0.00'}
                    </p>
                    <button
                        onClick={(e) => handleActionClick(e, handleAddToCart)}
                        className="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300 font-bold py-2 px-4 rounded-lg text-sm transition-colors duration-300 hover:bg-indigo-600 hover:text-white"
                    >
                        Add
                    </button>
                </div>
            </div>
        </Link>
    );
}