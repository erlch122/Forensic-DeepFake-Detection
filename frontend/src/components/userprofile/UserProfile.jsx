// src/components/UserProfile.jsx
import React from "react";
import { Link, useNavigate } from "react-router-dom";
import "./UserProfile.css";
import UserIcon from "./UserIcon.png"; // placeholder avatar
import Header from "../header/Header";  // site header component
import { useAuth } from "../../AuthContext"; // <-- make sure you use auth context

/**
 * UserProfile Component
 * ---------------------
 * Displays user's profile information including avatar, personal details,
 * and provides action buttons for editing profile or logging out.
 * 
 * Props:
 * - user: object containing user data fields such as firstName, lastName, email, etc.
 */
const UserProfile = ({ user }) => {

  const navigate = useNavigate();
  const { logout } = useAuth();


  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("accessToken")}`,
        },
      });
    } catch (err) {
      console.error("Logout API failed", err);
    } finally {
      // Clear local storage and update context
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      if (logout) logout(); // tell auth context user is logged out
      navigate("/login", { replace: true }); // force redirect
    }
  };


  // Define profile fields to display
  const profileFields = [
    { label: "First Name", value: user.firstName },
    { label: "Last Name", value: user.lastName },
    { label: "Username", value: user.username },
    { label: "Email", value: user.email },
    { label: "Role", value: user.role },
    { label: "Organisation", value: user.organisation },
    { label: "Badge Number", value: user.badge },
    { label: "Member Since", value: user.memberSince },
    { label: "Clearance Level", value: user.clearance },
    { label: "Contact", value: user.contact },
  ];

  return (
    <>
      {/* Header component */}
      <Header />

      {/* Main profile page container */}
      <div className="profile-page">
        <div className="page-container">
          {/* Page Title & Subtitle */}
          <h2 className="page__title">User Profile</h2>
          <p className="page__subtitle">
            Manage and view your account information for forensic analysis access
          </p>

          {/* Profile Panel */}
          <div className="panel profile-panel">
            
            {/* Profile Header: Avatar + Name + Email */}
            <div className="profile-header">
              <img src={UserIcon} alt="User" className="profile-avatar" />
              <div className="profile-info">
                <h3 className="profile-name">
                  {user.firstName} {user.lastName}
                </h3>
                <p className="profile-email">{user.email}</p>
              </div>
            </div>

            {/* Profile Details */}
            <div className="profile-details">
              {profileFields.map((field, index) => (
                <div className="profile-row" key={index}>
                  <span className="profile-label">{field.label}:</span>
                  <span className="profile-value">{field.value}</span>
                </div>
              ))}
            </div>

            {/* Action Buttons */}
              <div className="profile-actions">
                {/* Edit Profile */}
                <button
                  className="btn btn-profile-edit"
                  onClick={() => navigate("/edit-profile")}
                >
                  Edit Profile
                </button>

                {/* Logout */}
                <button className="btn btn-logout" onClick={handleLogout}>
                  Log Out
                </button>
              </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default UserProfile;
