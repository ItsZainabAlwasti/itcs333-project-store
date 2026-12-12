'use strict';

const form = document.getElementById('login-form');
const message = document.getElementById('message');

form.addEventListener('submit', async function (event) {
    event.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    message.textContent = '';

    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify({
                username: username,
                password: password
            })
        });

        if (response.status === 200) {
            message.style.color = 'green';
            message.textContent = 'Login successful!';
            window.location.href = '../index.html';
        } else if (response.status === 401) {
            message.style.color = 'red';
            message.textContent = 'Invalid username or password.';
        } else {
            message.style.color = 'red';
            message.textContent = 'Login failed. Please try again.';
        }

    } catch (error) {
        message.style.color = 'red';
        message.textContent = 'Unable to connect to the server.';
    }
});
const registerForm = document.getElementById('register-form');

registerForm.addEventListener('submit', async function (event) {
    event.preventDefault();

    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value;

    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify({ username, password })
        });

        if (response.status === 201) {
            message.style.color = 'green';
            message.textContent = 'Registration successful! You can now log in.';
            registerForm.reset();
        } else if (response.status === 409) {
            message.style.color = 'red';
            message.textContent = 'Username already exists.';
        } else if (response.status === 422) {
            message.style.color = 'red';
            message.textContent = 'Please enter valid registration details.';
        } else {
            message.style.color = 'red';
            message.textContent = 'Registration failed.';
        }
    } catch (error) {
        message.style.color = 'red';
        message.textContent = 'Unable to connect to the server.';
    }
});
