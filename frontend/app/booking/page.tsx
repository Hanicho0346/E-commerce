"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { products } from "@/data/products";
import { CheckCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { useAuth } from "@/context/AuthContext";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

const bookingSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Enter a valid email"),
  phone: z
    .string()
    .transform((val) => {
      let phone = val.replace(/\s+/g, "");
      if (phone.startsWith("09")) return "+251" + phone.slice(1);
      if (phone.startsWith("9")) return "+251" + phone;
      return phone;
    })
    .refine((val) => /^\+2519\d{8}$/.test(val), {
      message: "Enter a valid Ethiopian phone number",
    }),
  ethiopianMonth: z.string().min(1, "Select a month"),
  ethiopianDay: z.string().min(1, "Select a day"),
  time: z.string().min(1, "Select a time"),
  place: z.string().min(2, "Enter a location"),
});

type BookingForm = z.infer<typeof bookingSchema>;

const BookingPage = () => {
  const searchParams = useSearchParams();
  const productId = searchParams.get("product");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [generatedOtp, setGeneratedOtp] = useState("");
  const [verified, setVerified] = useState(false);

  const selectedProduct = products.find((p) => p.id === productId);

  const { requireAuth } = useAuth();

  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BookingForm>({
    resolver: zodResolver(bookingSchema),
  });

  const onSubmit = (data: BookingForm) => {
    if (!verified) {
      alert("Please verify your phone number first.");
      return;
    }

    requireAuth(() => {
      setSubmitted(true);
      console.log(data);
    });
  };

  const sendOtp = (phone: string) => {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(code);
    setOtpSent(true);

    alert(`Demo OTP: ${code}`);
  };
  const verifyOtp = () => {
    if (otp === generatedOtp) {
      setVerified(true);
      alert("Phone verified successfully!");
    } else {
      alert("Invalid OTP");
    }
  };

  if (!selectedProduct) {
    return (
      <div className="min-h-screen pt-32 flex flex-col items-center justify-center text-center">
        <h1 className="heading-lg mb-4">No Product Selected</h1>

        <Link href="/shop" className="btn-primary">
          Go to Shop
        </Link>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen pt-32 flex flex-col items-center justify-center text-center">
        <CheckCircle className="w-16 h-16 text-primary mb-6" />

        <h1 className="heading-lg mb-4">Booking Confirmed!</h1>

        <p className="body-text mb-6">
          Well send you a confirmation email shortly.
        </p>

        <Link href="/shop" className="btn-primary">
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20">
      <div className="max-w-lg mx-auto p-6">
        {/* Product */}
        <div className="mb-8 border border-border rounded-lg p-4 flex items-center gap-4">
          <Image
            src={selectedProduct.images[0]}
            alt={selectedProduct.name}
            width={80}
            height={80}
            className="rounded-md object-cover"
          />

          <div>
            <p className="label-text">Selected Product</p>
            <p className="body-text font-medium">{selectedProduct.name}</p>
            <p className="text-sm text-muted-foreground">
              ${selectedProduct.price}
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Name */}
          <div>
            <label className="label-text block mb-2">Full Name</label>

            <input
              {...register("name")}
              className="w-full border border-border px-4 py-3"
            />

            {errors.name && (
              <p className="text-red-500 text-sm mt-1">{errors.name.message}</p>
            )}
          </div>

          {/* Email */}
          <div>
            <label className="label-text block mb-2">Email</label>

            <input
              {...register("email")}
              type="email"
              className="w-full border border-border px-4 py-3"
            />

            {errors.email && (
              <p className="text-red-500 text-sm mt-1">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label className="label-text block mb-2">Phone</label>

            <div className="flex border border-border rounded-md overflow-hidden">
              <span className="px-3 flex items-center bg-muted text-sm">
                +251
              </span>

              <input
                {...register("phone")}
                placeholder="912345678"
                className="flex-1 px-3 py-3 outline-none"
              />

              <button
                type="button"
                onClick={() => sendOtp("")}
                className="px-4 text-sm bg-black text-white"
              >
                Verify
              </button>
            </div>

            {errors.phone && (
              <p className="text-red-500 text-sm mt-1">
                {errors.phone.message}
              </p>
            )}
          </div>
          {otpSent && !verified && (
            <div className="mt-3 flex gap-2">
              <input
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Enter OTP"
                className="flex-1 border border-border px-3 py-2"
              />

              <button
                type="button"
                onClick={verifyOtp}
                className="px-4 bg-green-600 text-white text-sm"
              >
                Confirm
              </button>
            </div>
          )}
          {/* Ethiopian Month & Day */}
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block font-medium mb-1">Month</label>
              <select
                {...register("ethiopianMonth")}
                className="w-full border border-gray-300 px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-black"
              >
                <option value="">Select Month</option>
                {[
                  "Meskerem",
                  "Tikimt",
                  "Hidar",
                  "Tahsas",
                  "Tir",
                  "Yekatit",
                  "Megabit",
                  "Miyazya",
                  "Ginbot",
                  "Sene",
                  "Hamle",
                  "Nehase",
                  "Pagumen",
                ].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              {errors.ethiopianMonth && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.ethiopianMonth.message}
                </p>
              )}
            </div>

            <div className="flex-1">
              <label className="block font-medium mb-1">Day</label>
              <select
                {...register("ethiopianDay")}
                className="w-full border border-gray-300 px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-black"
              >
                <option value="">Select Day</option>
                {[
                  "Segno",
                  "Maksegno",
                  "Erob",
                  "Hamuse",
                  "Arb",
                  "Kidame",
                  "Ehud",
                ].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              {errors.ethiopianDay && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.ethiopianDay.message}
                </p>
              )}
            </div>
          </div>

          {/* Place */}
          <div>
            <label className="block font-medium mb-1">Place</label>
            <input
              {...register("place")}
              className="w-full border border-gray-300 px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-black"
            />
            {errors.place && (
              <p className="text-red-500 text-sm mt-1">
                {errors.place.message}
              </p>
            )}
          </div>

          {/* Time */}
          <div>
            <label className="block font-medium mb-1">Time</label>
            <select
              {...register("time")}
              className="w-full border border-gray-300 px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-black"
            >
              <option value="">Select Time</option>
              {[
                "10:00 AM",
                "11:00 AM",
                "12:00 PM",
                "1:00 PM",
                "2:00 PM",
                "3:00 PM",
                "4:00 PM",
                "5:00 PM",
              ].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {errors.time && (
              <p className="text-red-500 text-sm mt-1">{errors.time.message}</p>
            )}
          </div>

          <button type="submit" className="btn-primary w-full">
            Confirm Booking
          </button>
        </form>
      </div>
    </div>
  );
};

export default BookingPage;
