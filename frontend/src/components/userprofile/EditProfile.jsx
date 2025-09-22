import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./UserProfile.css"; // CSS file for profile and edit page styling

/**
 * EditProfile Component
 * ---------------------
 * Allows a user to update their account information.
 * - Renders a form with inputs for all user fields.
 * - Updates shared user state on submit.
 * - Navigates back to the UserProfile page after saving.
 * 
 * Props:
 * - user: Object containing current user data
 * - setUser: Function to update user state in parent
 */
const EditProfile = ({ user, setUser }) => {
  const navigate = useNavigate(); 

  // Local state for form inputs, initialized with current user data
  const [formData, setFormData] = useState(user);

  /**
   * handleChange
   * Updates formData state when an input changes
   */
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  /**
   * handleSubmit
   * Saves changes to parent state and navigates back to UserProfile
   */
  const handleSubmit = (e) => {
    e.preventDefault();
    setUser(formData);       // Update shared user state
    navigate("/profile");    // Redirect back to profile page
  };

  return (
    <div className="profile-page"> {/* Full page background */}
      <div className="page-container"> {/* Centered content container */}

        {/* Page header */}
        <h2 className="page__title">Edit Profile</h2>
        <p className="page__subtitle">Update your account information</p>

        {/* Panel containing form */}
        <div className="panel profile-panel">
          <form onSubmit={handleSubmit}>
            {/* Dynamically render input fields for each user property */}
            {Object.keys(formData).map((key) => (
              <div className="form-group" key={key}>
                <label htmlFor={key}>
                  {key.replace(/([A-Z])/g, " $1")}:
                </label>
                <input
                  id={key}
                  name={key}
                  type="text"
                  value={formData[key]}
                  onChange={handleChange}
                />
              </div>
            ))}

            {/* Submit button */}
            <div style={{ marginTop: "20px" }}>
              <button type="submit" className="btn-edit">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default EditProfile;