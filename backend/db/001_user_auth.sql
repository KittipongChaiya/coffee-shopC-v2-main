-- =====================================================
-- Coffee Shop Management System - Database Schema
-- Phase 1: User Authentication & Basic UI
-- File: 001_user_auth.sql
-- =====================================================

-- Enable UUID extension for generating unique IDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable pgcrypto extension for password hashing
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =====================================================
-- ENUMS
-- =====================================================

-- User roles enum
CREATE TYPE user_role AS ENUM (
    'admin',
    'manager', 
    'staff',
    'customer'
);

-- User status enum
CREATE TYPE user_status AS ENUM (
    'active',
    'inactive',
    'suspended',
    'pending_verification'
);

-- Gender enum
CREATE TYPE gender_type AS ENUM (
    'male',
    'female',
    'other',
    'prefer_not_to_say'
);

-- =====================================================
-- TABLES
-- =====================================================

-- Users table (Core user authentication and basic info)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL DEFAULT 'customer',
    status user_status NOT NULL DEFAULT 'pending_verification',
    
    -- Personal Information
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    phone VARCHAR(20),
    date_of_birth DATE,
    gender gender_type,
    
    -- Profile Image
    profile_image_url TEXT,
    
    -- Authentication & Security
    email_verified BOOLEAN DEFAULT FALSE,
    email_verification_token VARCHAR(255),
    email_verification_expires_at TIMESTAMP WITH TIME ZONE,
    
    password_reset_token VARCHAR(255),
    password_reset_expires_at TIMESTAMP WITH TIME ZONE,
    
    last_login_at TIMESTAMP WITH TIME ZONE,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP WITH TIME ZONE,
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- User sessions table (For JWT token management and session tracking)
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Session Information
    session_token VARCHAR(255) UNIQUE NOT NULL,
    refresh_token VARCHAR(255) UNIQUE,
    device_info JSONB, -- Store device/browser information
    ip_address INET,
    user_agent TEXT,
    
    -- Session Status
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- User profiles table (Extended user information for customers)
CREATE TABLE user_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Address Information
    address_line_1 VARCHAR(255),
    address_line_2 VARCHAR(255),
    city VARCHAR(100),
    state_province VARCHAR(100),
    postal_code VARCHAR(20),
    country VARCHAR(100) DEFAULT 'Thailand',
    
    -- Preferences
    preferred_language VARCHAR(10) DEFAULT 'th',
    timezone VARCHAR(50) DEFAULT 'Asia/Bangkok',
    notification_preferences JSONB DEFAULT '{"email": true, "sms": false, "push": true}',
    
    -- Marketing & Communication
    marketing_consent BOOLEAN DEFAULT FALSE,
    marketing_consent_date TIMESTAMP WITH TIME ZONE,
    
    -- Additional Information
    notes TEXT,
    tags VARCHAR(255)[], -- Array of tags for customer segmentation
    
    -- Audit fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- User login history table (For security auditing)
CREATE TABLE user_login_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Login Information
    login_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    logout_at TIMESTAMP WITH TIME ZONE,
    ip_address INET,
    user_agent TEXT,
    device_info JSONB,
    
    -- Login Status
    login_successful BOOLEAN NOT NULL,
    failure_reason VARCHAR(255), -- If login failed
    session_id UUID REFERENCES user_sessions(id),
    
    -- Location (optional)
    location_data JSONB -- Can store city, country, etc.
);

-- Password history table (Prevent password reuse)
CREATE TABLE user_password_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- INDEXES
-- =====================================================

-- Users table indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_users_created_at ON users(created_at);
CREATE INDEX idx_users_email_verification_token ON users(email_verification_token);
CREATE INDEX idx_users_password_reset_token ON users(password_reset_token);

-- User sessions table indexes
CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX idx_user_sessions_session_token ON user_sessions(session_token);
CREATE INDEX idx_user_sessions_refresh_token ON user_sessions(refresh_token);
CREATE INDEX idx_user_sessions_expires_at ON user_sessions(expires_at);
CREATE INDEX idx_user_sessions_is_active ON user_sessions(is_active);

-- User profiles table indexes
CREATE INDEX idx_user_profiles_user_id ON user_profiles(user_id);
CREATE INDEX idx_user_profiles_city ON user_profiles(city);
CREATE INDEX idx_user_profiles_country ON user_profiles(country);

-- User login history table indexes
CREATE INDEX idx_user_login_history_user_id ON user_login_history(user_id);
CREATE INDEX idx_user_login_history_login_at ON user_login_history(login_at);
CREATE INDEX idx_user_login_history_ip_address ON user_login_history(ip_address);

-- User password history table indexes
CREATE INDEX idx_user_password_history_user_id ON user_password_history(user_id);
CREATE INDEX idx_user_password_history_created_at ON user_password_history(created_at);

-- =====================================================
-- TRIGGERS
-- =====================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at trigger to relevant tables
CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_sessions_updated_at 
    BEFORE UPDATE ON user_sessions 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_profiles_updated_at 
    BEFORE UPDATE ON user_profiles 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to automatically create user profile when user is created
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO user_profiles (user_id) VALUES (NEW.id);
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to create user profile automatically
CREATE TRIGGER create_user_profile_trigger
    AFTER INSERT ON users
    FOR EACH ROW EXECUTE FUNCTION create_user_profile();

-- Function to clean up expired sessions
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS TRIGGER AS $$
BEGIN
    DELETE FROM user_sessions 
    WHERE expires_at < CURRENT_TIMESTAMP 
    AND is_active = FALSE;
    RETURN NULL;
END;
$$ language 'plpgsql';

-- =====================================================
-- VIEWS
-- =====================================================

-- User details view (combines users and profiles)
CREATE VIEW user_details AS
SELECT 
    u.id,
    u.username,
    u.email,
    u.role,
    u.status,
    u.first_name,
    u.last_name,
    u.phone,
    u.date_of_birth,
    u.gender,
    u.profile_image_url,
    u.email_verified,
    u.last_login_at,
    u.created_at,
    u.updated_at,
    
    -- Profile information
    p.address_line_1,
    p.address_line_2,
    p.city,
    p.state_province,
    p.postal_code,
    p.country,
    p.preferred_language,
    p.timezone,
    p.notification_preferences,
    p.marketing_consent,
    p.notes,
    p.tags
FROM users u
LEFT JOIN user_profiles p ON u.id = p.user_id;

-- Active sessions view
CREATE VIEW active_user_sessions AS
SELECT 
    s.*,
    u.username,
    u.email,
    u.role
FROM user_sessions s
JOIN users u ON s.user_id = u.id
WHERE s.is_active = TRUE 
AND s.expires_at > CURRENT_TIMESTAMP;

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Function to hash password using bcrypt
CREATE OR REPLACE FUNCTION hash_password(password TEXT)
RETURNS TEXT AS $$
BEGIN
    RETURN crypt(password, gen_salt('bf', 12));
END;
$$ LANGUAGE plpgsql;

-- Function to verify password
CREATE OR REPLACE FUNCTION verify_password(password TEXT, hash TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN hash = crypt(password, hash);
END;
$$ LANGUAGE plpgsql;

-- Function to generate secure random token
CREATE OR REPLACE FUNCTION generate_secure_token(length INTEGER DEFAULT 32)
RETURNS TEXT AS $$
BEGIN
    RETURN encode(gen_random_bytes(length), 'hex');
END;
$$ LANGUAGE plpgsql;

-- Function to check if user can login (not locked, active, etc.)
CREATE OR REPLACE FUNCTION can_user_login(user_email TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    user_record users%ROWTYPE;
BEGIN
    SELECT * INTO user_record FROM users WHERE email = user_email;
    
    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;
    
    -- Check if user is active
    IF user_record.status != 'active' THEN
        RETURN FALSE;
    END IF;
    
    -- Check if user is locked
    IF user_record.locked_until IS NOT NULL AND user_record.locked_until > CURRENT_TIMESTAMP THEN
        RETURN FALSE;
    END IF;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- INITIAL DATA
-- =====================================================

-- Insert default admin user (password: admin123)
INSERT INTO users (
    username, 
    email, 
    password_hash, 
    role, 
    status, 
    first_name, 
    last_name,
    email_verified
) VALUES (
    'admin',
    'admin@coffeeshop.com',
    hash_password('admin123'),
    'admin',
    'active',
    'System',
    'Administrator',
    TRUE
);

-- Insert sample manager user (password: manager123)
INSERT INTO users (
    username, 
    email, 
    password_hash, 
    role, 
    status, 
    first_name, 
    last_name,
    email_verified
) VALUES (
    'manager',
    'manager@coffeeshop.com',
    hash_password('manager123'),
    'manager',
    'active',
    'Store',
    'Manager',
    TRUE
);

-- Insert sample staff user (password: staff123)
INSERT INTO users (
    username, 
    email, 
    password_hash, 
    role, 
    status, 
    first_name, 
    last_name,
    email_verified
) VALUES (
    'staff',
    'staff@coffeeshop.com',
    hash_password('staff123'),
    'staff',
    'active',
    'Coffee',
    'Staff',
    TRUE
);

-- =====================================================
-- PERMISSIONS & SECURITY
-- =====================================================

-- Create roles for different access levels
-- Note: These would typically be created by a DBA

-- Row Level Security (RLS) examples
-- Enable RLS on sensitive tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Policy examples (would need to be customized based on application logic)
-- Users can only see their own data unless they're admin/manager
CREATE POLICY user_isolation_policy ON users
    FOR ALL
    TO application_role
    USING (
        id = current_setting('app.current_user_id')::UUID 
        OR 
        (SELECT role FROM users WHERE id = current_setting('app.current_user_id')::UUID) IN ('admin', 'manager')
    );

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE users IS 'Core user table for authentication and basic user information';
COMMENT ON TABLE user_sessions IS 'Active user sessions for JWT token management';
COMMENT ON TABLE user_profiles IS 'Extended user profile information, primarily for customers';
COMMENT ON TABLE user_login_history IS 'Audit trail of user login attempts and sessions';
COMMENT ON TABLE user_password_history IS 'Password history to prevent password reuse';

COMMENT ON COLUMN users.password_hash IS 'Bcrypt hashed password';
COMMENT ON COLUMN users.failed_login_attempts IS 'Counter for failed login attempts, reset on successful login';
COMMENT ON COLUMN users.locked_until IS 'Account lock expiration timestamp';
COMMENT ON COLUMN user_sessions.device_info IS 'JSON object containing device/browser information';
COMMENT ON COLUMN user_profiles.notification_preferences IS 'JSON object for user notification preferences';
COMMENT ON COLUMN user_profiles.tags IS 'Array of tags for customer segmentation and marketing';

-- =====================================================
-- END OF SCHEMA
-- =====================================================
