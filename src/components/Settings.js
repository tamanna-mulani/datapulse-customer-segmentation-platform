import React, { useState, useEffect, useCallback } from 'react';
// Make sure you have a CSS file for styling this page
import './Settings.css'; // Or use './CustomerInsight.css' if styles are shared
import Navbar from './Navbar'; // Assuming Navbar component exists
import { useNavigate } from 'react-router-dom'; // Import for navigation

// --- Icons ---
// Keep only the icons needed for the remaining sections
import { Settings, Palette, HardDrive, Sun, Moon, UploadCloud } from 'lucide-react';

// --- Reusable Components (Using simple class names for CSS) ---
const Card = React.forwardRef(({ className, children, ...props }, ref) => (
    <div ref={ref} className={`card ${className || ''}`} {...props}> {children} </div>
));
const CardHeader = React.forwardRef(({ className, children, ...props }, ref) => (
    <div ref={ref} className={`card-header ${className || ''}`} {...props}> {children} </div>
));
const CardTitle = React.forwardRef(({ className, children, icon: Icon, ...props }, ref) => (
    <h3 ref={ref} className={`card-title ${className || ''}`} {...props}>
        {Icon && <Icon className="card-title-icon" />}
        <span className="card-title-text">{children}</span>
    </h3>
));
const CardContent = React.forwardRef(({ className, children, ...props }, ref) => (
    <div ref={ref} className={`card-content ${className || ''}`} {...props}> {children} </div>
));
const Button = ({ children, onClick, disabled, className, icon: Icon, ...props }) => (
    <button onClick={onClick} disabled={disabled} className={`button ${className || ''} ${disabled ? 'button-disabled' : ''}`} {...props}>
         {Icon && <Icon className="button-icon" />}
         {children}
    </button>
);

// --- Settings Page Component ---
const SettingsPage = () => {
    // --- State ---
    // Theme: Load from localStorage or default to 'light'
    const [theme, setTheme] = useState(() => localStorage.getItem('dataPulseTheme') || 'light');

    // --- Hook for Navigation ---
    const navigate = useNavigate();

    // --- Effects ---
    // Apply theme class to <html> element when theme changes
    useEffect(() => {
        const root = window.document.documentElement;
        root.classList.remove('light', 'dark'); // Remove previous theme
        root.classList.add(theme); // Add current theme
        localStorage.setItem('dataPulseTheme', theme); // Save preference
    }, [theme]);

    // --- Handlers ---
    const handleThemeToggle = () => {
        setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
    };

    const handleUploadNavigate = () => {
        navigate('/upload-customer-data'); // Navigate to your upload route
    };


    // --- Render Logic ---
    return (
        // Use the same page container as your other pages
        <div className="dashboard-page-container">
            <Navbar />
            <main className="dashboard-main-content">
                <h1 className="dashboard-title">Settings</h1>

                {/* Grid for settings cards (maybe only 1 column needed now) */}
                <div className="settings-grid simple"> {/* Add 'simple' class for potentially different grid */}

                    {/* --- Appearance Card --- */}
                    <Card className="settings-card appearance-card">
                        <CardHeader>
                            <CardTitle icon={Palette}>Appearance</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="setting-item">
                                <label>Theme</label>
                                <div className="theme-toggle">
                                    <button
                                        onClick={() => setTheme('light')}
                                        className={`theme-button ${theme === 'light' ? 'active' : ''}`}
                                        aria-label="Switch to Light Theme"
                                    >
                                        <Sun className="theme-icon" /> Light
                                    </button>
                                    <button
                                        onClick={() => setTheme('dark')}
                                        className={`theme-button ${theme === 'dark' ? 'active' : ''}`}
                                        aria-label="Switch to Dark Theme"
                                    >
                                        <Moon className="theme-icon" /> Dark
                                    </button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* --- Data Management Card --- */}
                    <Card className="settings-card data-card">
                        <CardHeader>
                            <CardTitle icon={HardDrive}>Data Management</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="setting-item">
                                <p className="setting-description">Upload a new dataset or update the existing customer data.</p>
                                <Button onClick={handleUploadNavigate} className="upload-button" icon={UploadCloud}>
                                    Go to Upload Data Page
                                 </Button>
                             </div>
                        </CardContent>
                    </Card>

                    {/* Application Defaults Card - REMOVED */}
                    {/* Account Card - REMOVED */}

                </div>
            </main>
        </div>
    );
};

export default SettingsPage;