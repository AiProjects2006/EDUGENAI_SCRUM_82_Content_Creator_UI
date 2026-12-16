import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    AlertCircle,
    Camera,
    CheckCircle2,
    KeyRound,
    LogOut,
    Mail,
    Phone,
    RotateCcw,
    Save,
    Sparkles,
    Trash2,
    UserRound,
    X
} from "lucide-react";

import BackofficeLayout from "../../../components/layout/BackofficeLayout";
import CreatorSidebar from "../../../components/layout/Sidebar/CreatorSidebar.jsx";
import { useCreatorAuth } from "../../../context/CreatorAuthContext";
import { syncCreatorProfileAcrossCourses } from "../../../services/backofficeService";
import {
    changeCreatorPassword,
    fetchCreatorProfileFromBackoffice
} from "../../../services/creatorAuthService";

import "./Settings.css";

function resizeImageToDataUrl(file, maxSize = 240, quality = 0.85) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement("canvas");
                let { width, height } = img;
                if (width > height) {
                    if (width > maxSize) {
                        height = Math.round((height * maxSize) / width);
                        width = maxSize;
                    }
                } else if (height > maxSize) {
                    width = Math.round((width * maxSize) / height);
                    height = maxSize;
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL("image/jpeg", quality));
            };
            img.onerror = reject;
            img.src = reader.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function getInitials(name = "") {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "CC";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function buildProfileState(user) {
    const resolvedName =
        user?.fullName ||
        [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
        user?.username ||
        "";

    return {
        fullName: resolvedName,
        email: user?.email || "",
        contactNumber: user?.contactNumber || "",
        bio: user?.bio || "",
        avatarUrl: user?.avatarUrl || ""
    };
}

function Settings() {
    const navigate = useNavigate();
    const { user, updateProfile, logout } = useCreatorAuth();
    const fileInputRef = useRef(null);

    const [profile, setProfile] = useState(() => buildProfileState(user));
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [isLive, setIsLive] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [feedback, setFeedback] = useState(null);

    // Simple Change Password modal
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [passwords, setPasswords] = useState({
        current: "",
        next: "",
        confirm: ""
    });
    const [passwordSaving, setPasswordSaving] = useState(false);
    const [passwordFeedback, setPasswordFeedback] = useState(null);

    const loadProfile = useCallback(async () => {
        setLoading(true);
        try {
            const fresh = user?.id ? await fetchCreatorProfileFromBackoffice(user.id) : null;
            if (fresh) {
                setProfile(buildProfileState(fresh));
                setIsLive(true);
            } else {
                setProfile(buildProfileState(user));
                setIsLive(false);
            }
            setDirty(false);
        } catch {
            setProfile(buildProfileState(user));
            setIsLive(false);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            loadProfile();
        }, 0);
        return () => window.clearTimeout(timer);
    }, [loadProfile]);

    const handleFieldChange = (field, value) => {
        setProfile((prev) => ({ ...prev, [field]: value }));
        setDirty(true);
        setFeedback(null);
    };

    const handlePhotoUpload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        try {
            const dataUrl = await resizeImageToDataUrl(file);
            handleFieldChange("avatarUrl", dataUrl);
        } catch {
            setFeedback({ type: "error", text: "Could not read selected image." });
        }
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        if (saving) return;

        if (!profile.fullName.trim()) {
            setFeedback({ type: "error", text: "Please enter your full name." });
            return;
        }
        if (!profile.email.trim() || !profile.email.includes("@")) {
            setFeedback({ type: "error", text: "Please enter a valid email address." });
            return;
        }

        setSaving(true);
        setFeedback(null);
        try {
            // Content Creator UI -> API Gateway (:8087) -> Backoffice API (:8086) -> User Service (:8081)
            const updated = await updateProfile({
                fullName: profile.fullName.trim(),
                email: profile.email.trim(),
                contactNumber: profile.contactNumber.trim(),
                bio: profile.bio.trim(),
                avatarUrl: profile.avatarUrl || null
            });

            // Sync updated creator name & avatar to authored courses via Backoffice API -> Course Service (:8082)
            await syncCreatorProfileAcrossCourses({
                creatorId: updated?.id,
                creatorEmail: updated?.email,
                creatorName: updated?.fullName,
                creatorAvatar: updated?.avatarUrl || null
            });

            setIsLive(Boolean(updated?.userServiceSynced ?? true));
            setDirty(false);
            setFeedback({ type: "success", text: "Profile updated and synced successfully!" });
            window.setTimeout(() => {
                setFeedback((curr) => (curr?.type === "success" ? null : curr));
            }, 3200);
        } catch (err) {
            setFeedback({
                type: "error",
                text: err.message || "Could not save profile. Please verify backend services are running."
            });
        } finally {
            setSaving(false);
        }
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        setPasswordFeedback(null);

        if (!passwords.current || !passwords.next || !passwords.confirm) {
            setPasswordFeedback({ type: "error", text: "Please fill in all password fields." });
            return;
        }
        if (passwords.next.length < 8) {
            setPasswordFeedback({ type: "error", text: "New password must be at least 8 characters." });
            return;
        }
        if (passwords.next !== passwords.confirm) {
            setPasswordFeedback({ type: "error", text: "New passwords do not match." });
            return;
        }

        setPasswordSaving(true);
        try {
            await changeCreatorPassword({
                currentPassword: passwords.current,
                newPassword: passwords.next
            });
            setPasswords({ current: "", next: "", confirm: "" });
            setPasswordFeedback({ type: "success", text: "Password updated successfully!" });
            window.setTimeout(() => {
                setShowPasswordModal(false);
                setPasswordFeedback(null);
            }, 1300);
        } catch (err) {
            setPasswordFeedback({
                type: "error",
                text: err.message || "Failed to update password."
            });
        } finally {
            setPasswordSaving(false);
        }
    };

    const handleLogout = async () => {
        const confirmed = window.confirm("Sign out of your Content Creator session?");
        if (!confirmed) return;
        await logout();
        navigate("/login");
    };

    return (
        <BackofficeLayout sidebar={<CreatorSidebar />}>
            <section className="ps-page">
                <div className="ps-shell">
                    <header className="ps-header">
                        <div>
                            <span className="ps-eyebrow">CREATOR STUDIO</span>
                            <h1>Profile Settings</h1>
                            <p>Keep your name, photo, and contact details fresh across your courses.</p>
                        </div>

                        <span
                            className={`ps-sync-pill ${isLive ? "is-live" : "is-offline"}`}
                            title="Connected via API Gateway → Backoffice API → User & Course Services"
                        >
                            <i />
                            {loading ? "Syncing..." : isLive ? "Synced" : "Offline"}
                        </span>
                    </header>

                    {feedback && (
                        <div className={`ps-banner ${feedback.type}`} role="status">
                            {feedback.type === "success" ? (
                                <CheckCircle2 size={16} />
                            ) : (
                                <AlertCircle size={16} />
                            )}
                            <span>{feedback.text}</span>
                        </div>
                    )}

                    <div className="ps-grid">
                        {/* Left: Creative Live Educator Card */}
                        <aside className="ps-preview-card">
                            <div className="ps-cover">
                                <span className="ps-cover-pill">
                                    <Sparkles size={12} /> Content Creator
                                </span>
                            </div>

                            <div className="ps-avatar-wrap">
                                <div className="ps-avatar">
                                    {profile.avatarUrl ? (
                                        <img
                                            src={profile.avatarUrl}
                                            alt={profile.fullName || "Creator Avatar"}
                                        />
                                    ) : (
                                        <span>{getInitials(profile.fullName)}</span>
                                    )}
                                </div>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handlePhotoUpload}
                                    style={{ display: "none" }}
                                />

                                <button
                                    type="button"
                                    className="ps-camera-fab"
                                    onClick={() => fileInputRef.current?.click()}
                                    title="Upload profile picture"
                                >
                                    <Camera size={14} />
                                </button>
                            </div>

                            <div className="ps-preview-body">
                                <h2>{profile.fullName.trim() || "Content Creator"}</h2>
                                <span className="ps-preview-email">
                                    {profile.email.trim() || "No email added"}
                                </span>
                                <p className="ps-preview-bio">
                                    {profile.bio.trim() ||
                                        "Add a short bio so learners recognize you on your courses."}
                                </p>

                                <div className="ps-photo-row">
                                    <button
                                        type="button"
                                        className="ps-soft-btn"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <Camera size={14} />
                                        {profile.avatarUrl ? "Change Photo" : "Upload Photo"}
                                    </button>

                                    {profile.avatarUrl && (
                                        <button
                                            type="button"
                                            className="ps-remove-btn"
                                            onClick={() => handleFieldChange("avatarUrl", "")}
                                            title="Remove photo"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="ps-preview-footer">
                                <button
                                    type="button"
                                    className="ps-link-btn"
                                    onClick={() => {
                                        setPasswordFeedback(null);
                                        setShowPasswordModal(true);
                                    }}
                                >
                                    <KeyRound size={15} />
                                    Change Password
                                </button>

                                <button
                                    type="button"
                                    className="ps-link-btn danger"
                                    onClick={handleLogout}
                                >
                                    <LogOut size={15} />
                                    Sign Out
                                </button>
                            </div>
                        </aside>

                        {/* Right: Simple Normal Profile Form */}
                        <form className="ps-form-card" onSubmit={handleSaveProfile}>
                            <div className="ps-form-head">
                                <h3>Personal Information</h3>
                                <span>Shown on your studio &amp; course cards</span>
                            </div>

                            <div className="ps-fields">
                                <label className="ps-field">
                                    <span>
                                        <UserRound size={14} /> Full Name
                                    </span>
                                    <input
                                        type="text"
                                        value={profile.fullName}
                                        onChange={(e) => handleFieldChange("fullName", e.target.value)}
                                        placeholder="Enter your full name"
                                        required
                                    />
                                </label>

                                <label className="ps-field">
                                    <span>
                                        <Mail size={14} /> Email Address
                                    </span>
                                    <input
                                        type="email"
                                        value={profile.email}
                                        onChange={(e) => handleFieldChange("email", e.target.value)}
                                        placeholder="creator@edugenai.com"
                                        required
                                    />
                                </label>

                                <label className="ps-field">
                                    <span>
                                        <Phone size={14} /> Phone Number
                                    </span>
                                    <input
                                        type="tel"
                                        value={profile.contactNumber}
                                        onChange={(e) => handleFieldChange("contactNumber", e.target.value)}
                                        placeholder="e.g. 0771234567"
                                    />
                                </label>

                                <label className="ps-field">
                                    <span>
                                        <Sparkles size={14} /> Short Bio
                                    </span>
                                    <textarea
                                        rows={3}
                                        value={profile.bio}
                                        onChange={(e) => handleFieldChange("bio", e.target.value)}
                                        placeholder="e.g. Primary Mathematics & ICT Educator"
                                        maxLength={220}
                                    />
                                </label>
                            </div>

                            <div className="ps-form-actions">
                                <button
                                    type="button"
                                    className="ps-reset-btn"
                                    onClick={loadProfile}
                                    disabled={saving || !dirty}
                                >
                                    <RotateCcw size={14} />
                                    Reset
                                </button>

                                <button
                                    type="submit"
                                    className="ps-save-btn"
                                    disabled={saving}
                                >
                                    <Save size={15} />
                                    {saving ? "Saving..." : "Save Profile"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </section>

            {/* Simple Change Password Modal */}
            {showPasswordModal && (
                <div
                    className="ps-modal-overlay"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget && !passwordSaving) {
                            setShowPasswordModal(false);
                        }
                    }}
                >
                    <div className="ps-modal">
                        <div className="ps-modal-head">
                            <div>
                                <h3>Change Password</h3>
                                <p>Update your account sign-in password.</p>
                            </div>
                            <button
                                type="button"
                                className="ps-modal-close"
                                onClick={() => setShowPasswordModal(false)}
                                disabled={passwordSaving}
                                aria-label="Close"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form className="ps-modal-form" onSubmit={handlePasswordSubmit}>
                            <label className="ps-field">
                                <span>Current Password</span>
                                <input
                                    type="password"
                                    value={passwords.current}
                                    onChange={(e) =>
                                        setPasswords((p) => ({ ...p, current: e.target.value }))
                                    }
                                    placeholder="Enter current password"
                                    disabled={passwordSaving}
                                />
                            </label>

                            <label className="ps-field">
                                <span>New Password</span>
                                <input
                                    type="password"
                                    value={passwords.next}
                                    onChange={(e) =>
                                        setPasswords((p) => ({ ...p, next: e.target.value }))
                                    }
                                    placeholder="At least 8 characters"
                                    disabled={passwordSaving}
                                />
                            </label>

                            <label className="ps-field">
                                <span>Confirm New Password</span>
                                <input
                                    type="password"
                                    value={passwords.confirm}
                                    onChange={(e) =>
                                        setPasswords((p) => ({ ...p, confirm: e.target.value }))
                                    }
                                    placeholder="Re-enter new password"
                                    disabled={passwordSaving}
                                />
                            </label>

                            {passwordFeedback && (
                                <div className={`ps-banner ${passwordFeedback.type}`}>
                                    {passwordFeedback.type === "success" ? (
                                        <CheckCircle2 size={15} />
                                    ) : (
                                        <AlertCircle size={15} />
                                    )}
                                    <span>{passwordFeedback.text}</span>
                                </div>
                            )}

                            <div className="ps-form-actions">
                                <button
                                    type="button"
                                    className="ps-reset-btn"
                                    onClick={() => setShowPasswordModal(false)}
                                    disabled={passwordSaving}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="ps-save-btn"
                                    disabled={passwordSaving}
                                >
                                    {passwordSaving ? "Updating..." : "Update Password"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </BackofficeLayout>
    );
}

export default Settings;
