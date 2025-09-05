/* JavaScript programming style for COMP30022 IT Project
 * Adapted by Kerui Huang (keruih@student.unimelb.edu.au) on behalf of Group-62 30/08/2025
 * Adapted from Nathanael Hananto Putro (nputro@student.unimelb.edu.au) 01/10/2021 TypeScript programming style
 *
 */




/* Constant definitions and imports
 * 
 * Global constant definitions are in UPPER_CASE
 * Imports go before constant definitions
 * Use require() for Node.js modules or import for ES6 modules
 * Import specific modules wherever possible;
 * wildcard imports should be avoided
 */
/* GOOD:
 */
const express = require('express');
const { body, validationResult } = require('express-validator');
const { User, Upload } = require('../models');
const DEFAULT_PAGE_SIZE = 20;
const MAX_FILE_SIZE = 10485760;
function someFunc() {
    // ...
}
/* BAD
 */
/* Definitions and includes are mixed up */
const { body, param, validationResult } = require('express-validator');
const SOME_SECRET = "much wow, such secret.";
/* Global constant definitions are given names like variables */
const other_secret = "very amaze, another secret.";
/* No spacing between includes, definitions, and functions */
function anotherFunc() {
    // ...
}
/* Variables
 *
 * Give them useful camelCase names, and
 * initialise them to something that makes sense where necessary.
 * Use const for values that won't change, let for block-scoped variables,
 * avoid var unless specifically needed for function scoping.
 */
/* GOOD:
 */
async function yetAnotherFunc() {
    let contactCount = 0;
    const queryResponse = await User.findAll();
    const isValid = true;
}
/* BAD:
 */
async function badFunc() {
    /* Variables in ALL_CAPS - this may be confused with a global constant. */
    let NOT_A_CONSTANT = "this is not a global constant";
    /* Overly abbreviated variable names make things hard. */
    const qRes = await User.findAll();
    
    /* Using var when let/const would be better */
    var shouldUseConst = "this value never changes";
}
/* Spacing
 *
 * Space intelligently, vertically to group blocks of code that are doing a specific operation,
 * or to separate variable declarations from other code.
 * One tab (4-spaces) of indentation within either a function or a loop.
 * Spaces after commas.
 * Space between ) and {.
 * Closing brace goes on its own line.
 */
/* GOOD
 */
function goodFunc() {
    let counter = 0;
    
    for (let i = 100; i >= 0; i--) {
        console.log(`${i} bottles of beer, take one down and pass it around,
                     ${i - 1} bottles of beer and pass it around.`);
    }
}
/* BAD
 */
function anotherBadFunc() {
    let counter = 0;
    /* No space between variable declarations and the rest of the function.
     * No spaces around the boolean operators. */
    for (let i=100;i>=0;i--) {
    /* No indentation
     * Line can be broken down to two shorter lines. */
    console.log(`${i} bottles of beer, take one down and pass it around, ${i - 1} bottles of beer and pass it around.`);
    
    /* Spacing for no good reason.
     * Closing brace not on its own line */
    } }
/* Braces
 *
 * Opening braces go on the same line as the loop or function name.
 * Closing braces go on their own line.
 * Closing braces go at the same indentation level as the thing they are closing.
 */
/* GOOD
 */
function runningOutOfGoodNamesFunc() {
    
    // ...
    
    for (let i = 0; i < array.length; i++) {
        // ...
    }
}
/* BAD
 */
function runningOutOfBadNamesFunc() {
    
    // ...
    
    /* Opening brace on a different line to the for loop open. */
    for (let i = 0; i < array.length; i++)
    {
        // ...
        /* Closing brace at a different indentation to the thing it is closing.
         * Closing brace not on its own line. */
        } }
/* Commenting
 *
 * Any interesting code should have a comment to explain itself.
 * Do not comment overly obvious things - it is better to write code that documents itself.
 * Use // for single-line comments and /*  ...  * / for multi-line comments.
 */
/* GOOD:
 */
/* Function to calculate the factorial of a number */
function factorial(x) {
    /* Invalid value in case input doesn't make sense */
    let product = -1;
    
    /* Factorials are only defined for positive integers */
    if (x > 0) {
        /* Change to a valid value so the multiplication loop works */
        product = 1;
        
        for (let i = 2; i <= x; i++) {
            product *= i;
        }
    }
    
    return product;
}
/* BAD
 */
/* No explanation on what the function is doing */
function unknownFunc(x) {
    /* Commenting obvious things */
    /* Return the value of x multiplied by itself */  
    return x * x;
}
/* Async/Await and Error Handling
 *
 * Use async/await instead of .then() chains for better readability.
 * Always handle errors properly with try-catch blocks.
 * Use meaningful error messages.
 */
/* GOOD:
 */
async function getUserData(userId) {
    try {
        const user = await User.findByPk(userId);
        
        if (!user) {
            throw new Error('User not found');
        }
        
        return user;
    } catch (error) {
        console.error('Error fetching user:', error);
        throw error;
    }
}
/* BAD:
 */
function getUserDataBad(userId) {
    /* Using .then() chains when async/await would be cleaner */
    return User.findByPk(userId)
        .then(user => {
            if (!user) {
                throw new Error('User not found');
            }
            return user;
        })
        .catch(error => {
            /* Poor error handling */
            console.log('oops');
            throw error;
        });
}
/* Code structure
 *
 * Fail fast - input validation should happen first, then do the computation.
 * Structure the code so that all error handling happens in an easy to read location.
 * Use early returns to avoid deep nesting.
 */
/* GOOD:
 */
function processUserInput(input) {
    if (!input || typeof input !== 'string') {
        throw new Error('Input must be a non-empty string');
    }
    
    if (input.length < 3) {
        throw new Error('Input too short');
    }
    
    /* Do computations here */
    return input.toUpperCase().trim();
}
/* BAD
 */
function processUserInputBad(input) {
    if (input && typeof input === 'string' && input.length >= 3) {
        /* Lots of computation here, pushing the error handling off the screen. */
        return input.toUpperCase().trim();
    } else {
        throw new Error('Invalid input');
    }
}
/* Arrow Functions and Function Declarations
 *
 * Use function declarations for main functions that might be hoisted.
 * Use arrow functions for callbacks, array methods, and short inline functions.
 * Be consistent within the same file/module.
 */
/* GOOD:
 */
function mainFunction(data) {
    const processedData = data
        .filter(item => item.isValid)
        .map(item => ({ ...item, processed: true }))
        .sort((a, b) => a.name.localeCompare(b.name));
    
    return processedData;
}
/* BAD:
 */
/* Inconsistent mixing of arrow functions and function declarations */
const mainFunctionBad = (data) => {
    function filterValid(item) {
        return item.isValid;
    }
    
    const processedData = data.filter(filterValid);
    return processedData;
}
/* Object and Array Destructuring
 *
 * Use destructuring for cleaner code when extracting multiple properties.
 * Don't over-destructure - if you only need one property, direct access is fine.
 */
/* GOOD:
 */
function handleUserRequest(req, res) {
    const { username, email, password } = req.body;
    const userId = req.user.id; // Direct access for single property
    
    // Use the destructured variables
    const newUser = { username, email, hashedPassword: hash(password) };
}
/* BAD:
 */
function handleUserRequestBad(req, res) {
    /* Over-destructuring when you only need the id */
    const { user: { id: userId } } = req;
    
    /* Not using destructuring when it would be cleaner */
    const username = req.body.username;
    const email = req.body.email;
    const password = req.body.password;
}