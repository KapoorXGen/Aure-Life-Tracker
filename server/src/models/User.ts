import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    fullName: {
        type: String,
        required: true,
        trim: true,
    },
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        unique: true,
    },
    title: {
        type: String,
        trim: true,
        default: "",
        maxlength: 100,
    },
    bio: {
        type: String,
        trim: true,
        default: "",
        maxlength: 500,
    },
    dateOfBirth: {
        type: String,
        trim: true,
        default: "",
    },
    currentStreak: {
        type: Number,
        min: 0,
        default: 0,
    },
    passwordHash: {
        type: String,
        required: true,
        select: false,
    },
    passwordResetToken: {
        type: String,
        select: false,
    },
    passwordResetTokenExpiry: {
        type: Date,
        select: false,
    },
}, {
    timestamps: true,
});

const User = mongoose.model("User", userSchema);

export default User;