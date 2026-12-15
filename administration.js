INSERT INTO public.profiles
    (id, full_name, email, department, role, is_approved, is_active)
SELECT
    id,
    COALESCE(raw_user_meta_data->>'full_name', 'Administrator'),
    email,
    COALESCE(raw_user_meta_data->>'department', 'BCA'),
    'admin',
    true,
    true
FROM auth.users
WHERE lower(email) = lower('YOUR_REGISTERED_EMAIL')
ON CONFLICT (id)
DO UPDATE SET
    role = 'admin',
    is_approved = true,
    is_active = true;

    UPDATE public.profiles
SET role = 'admin',
    is_approved = true,
    is_active = true
WHERE email = 'YOUR_EMAIL_ADDRESS';