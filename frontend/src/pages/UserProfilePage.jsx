// src/pages/UserProfilePage.jsx
import React from "react";
import UserProfile from "../components/userprofile/UserProfile";

/**
 * UserProfilePage
 * ---------------
 * Thin wrapper that takes `user` from App.js and passes it to UserProfile.
 */
export default function UserProfilePage({ user }) {
  return <UserProfile user={user} />;
}


