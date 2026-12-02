// ============================================================
// js/auth.js — Login & Signup (API-backed)
// NOTE: API is defined in main.js (window.API)
// ============================================================

$(document).ready(function () {

    // If already logged in, redirect
    $.get(API + '?action=me', function (res) {
        if (res.user) {
            const redirect = new URLSearchParams(window.location.search).get('redirect');
            window.location.replace(redirect || 'index.html');
        }
    });

    function showError(id, msg) {
        $('#' + id).removeClass('auth-success').addClass('auth-error')
            .html('⚠️ ' + msg).slideDown(200);
    }
    function showSuccess(id, msg) {
        $('#' + id).removeClass('auth-error').addClass('auth-success')
            .html(msg).slideDown(200);
    }
    function redirectAfterAuth() {
        const redirect = new URLSearchParams(window.location.search).get('redirect');
        setTimeout(function () { window.location.replace(redirect || 'index.html'); }, 800);
    }

    // Tab switcher
    $('.auth-tab').on('click', function () {
        const tab = $(this).data('tab');
        $('.auth-tab').removeClass('active');
        $(this).addClass('active');
        $('.auth-form').hide();
        $('#' + tab + '-form').fadeIn(200);
        $('#login-error, #signup-error').html('').hide();
    });

    // --- LOGIN ---
    $('#login-form').on('submit', function (e) {
        e.preventDefault();
        $('#login-error').html('').hide();

        const email = $('#login-email').val().trim();
        const password = $('#login-password').val();

        if (!email) return showError('login-error', 'Enter your email.');
        if (!/^\S+@\S+\.\S+$/.test(email)) return showError('login-error', 'Invalid email address.');
        if (!password) return showError('login-error', 'Enter your password.');

        $.ajax({
            url: API + '?action=login',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({ email, password }),
            success: function (res) {
                if (res.error) return showError('login-error', res.error);
                showSuccess('login-error', '✅ Login successful! Redirecting…');
                redirectAfterAuth();
            },
            error: function (xhr) {
                const res = JSON.parse(xhr.responseText || '{}');
                showError('login-error', res.error || 'Login failed.');
            }
        });
    });

    // --- SIGNUP ---
    $('#signup-form').on('submit', function (e) {
        e.preventDefault();
        $('#signup-error').html('').hide();

        const name = $('#signup-name').val().trim();
        const email = $('#signup-email').val().trim().toLowerCase();
        const password = $('#signup-password').val();
        const confirm = $('#signup-confirm').val();

        if (!name || name.length < 2) return showError('signup-error', 'Name must be at least 2 characters.');
        if (!email) return showError('signup-error', 'Enter your email.');
        if (!/^\S+@\S+\.\S+$/.test(email)) return showError('signup-error', 'Invalid email address.');
        if (!password) return showError('signup-error', 'Enter a password.');
        if (password.length < 6) return showError('signup-error', 'Password must be at least 6 characters.');
        if (!/[a-zA-Z]/.test(password)) return showError('signup-error', 'Password must contain a letter.');
        if (!/\d/.test(password)) return showError('signup-error', 'Password must contain a number.');
        if (password !== confirm) return showError('signup-error', 'Passwords do not match.');

        $.ajax({
            url: API + '?action=signup',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({ name, email, password }),
            success: function (res) {
                if (res.error) return showError('signup-error', res.error);
                showSuccess('signup-error', '✅ Account created! Redirecting…');
                redirectAfterAuth();
            },
            error: function (xhr) {
                const res = JSON.parse(xhr.responseText || '{}');
                showError('signup-error', res.error || 'Signup failed.');
            }
        });
    });
});