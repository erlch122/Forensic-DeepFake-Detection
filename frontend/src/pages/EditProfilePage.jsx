// src/pages/EditProfilePage.jsx
import React from "react";
import Header from "../components/header/Header";
import EditProfile from "../components/userprofile/EditProfile";

export default function EditProfilePage({ user, setUser }) {
  return (
    <>
      <Header />
      <EditProfile user={user} setUser={setUser} />
    </>
  );
}
