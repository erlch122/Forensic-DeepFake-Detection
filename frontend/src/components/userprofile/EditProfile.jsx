import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./EditProfile.css";
import { useAuth } from "../../AuthContext";

const API_URL = process.env.REACT_APP_API_URL;

const EditProfile = ({ user }) => {
  const navigate = useNavigate();
  const { user: authUser, accessToken, setUser } = useAuth();


  // Keep only the relevant fields
  const [formData, setFormData] = useState({
    username: user.username || "",
    email: user.email || "",
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    role: user.role || "",
    groupName: user.groupName || "",
  });

  // Editable fields only
  const editableFields = ["username", "email", "firstName", "lastName"];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [showErr, setShowErr] = useState(false);

  const showError = (message) => {
    setErr(message);
    setShowErr(true);
  };

  const clearErrOnChange = (setter) => (e) => {
    setter(e.target.value);
    if (showErr) setShowErr(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Optional: basic client-side validation
    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      return showError("First and last name are required.");
    }
    if (!formData.email.trim()) {
      return showError("Email is required.");
    }

    setLoading(true);
    setErr("");
    setShowErr(false);

    try {
      const res = await fetch(`${API_URL}/api/auth/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${accessToken}`,
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(JSON.stringify(data));
      }

      setUser(prev => ({ ...prev, ...data.user }));
      navigate("/profile");
    } catch (e2) {
      let message = "Unable to update profile.";

      try {
        const parsed = JSON.parse(e2.message);
        if (parsed?.error) message = parsed.error;
      } catch {
        message = e2.message || message;
      }

      showError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="edit-profile-page">
      <div className="page-container">
        <h2 className="page__title">Edit Profile</h2>
        <p className="page__subtitle">Update your account information</p>

        <div className="panel profile-panel">
          <form onSubmit={handleSubmit}>
            {Object.keys(formData).map((key) => (
              <div className="form-group" key={key}>
                <label htmlFor={key}>
                  {key
                    .replace(/([A-Z])/g, " $1")
                    .replace(/^./, (str) => str.toUpperCase())}
                  :
                </label>

                {editableFields.includes(key) ? (
                  <input
                    id={key}
                    name={key}
                    type={key === "email" ? "email" : "text"}
                    value={formData[key]}
                    onChange={handleChange}
                  />
                ) : (
                  <input
                    id={key}
                    name={key}
                    type="text"
                    value={formData[key]}
                    readOnly
                    className="input--readonly"
                  />
                )}
              </div>
            ))}

            <div style={{ marginTop: "20px" }}>
              <button type="submit" className="btn-edit" disabled={loading}>
                {loading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default EditProfile;