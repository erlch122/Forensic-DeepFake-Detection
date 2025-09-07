# COMP30022 Coding Standards Guide

## References
- **CSS Standards**: Adapted from The Google HTML/CSS Style Guide
- **JavaScript Standards**: Adapted by Kerui Huang (keruih@student.unimelb.edu.au) on behalf of Group-62 30/08/2025, from Nathanael Hananto Putro (nputro@student.unimelb.edu.au) 01/10/2021 TypeScript programming style

---

## CSS Standards

### General Rules

**Use Valid CSS**
- Use valid CSS code where possible
- Test with tools like the W3C CSS validator
- Valid CSS ensures proper usage and helps identify unused code

**Avoid ID Selectors**
- Use class selectors instead of ID selectors
- IDs are difficult to guarantee uniqueness across components

```css
/* Not good */
#example {}

/* Good */
.example {}
```

### Naming Conventions

**Class Names**
- Use meaningful or generic names that reflect purpose
- Keep names as short as possible but as long as necessary
- Use hyphens to separate words

```css
/* Not good */
.yee-1901 {}
.button-green {}
.demoimage {}

/* Good */
.gallery {}
.nav {}
.video-id {}
```

**Prefixes (Optional)**
- Use application-specific prefixes for large projects
- Format: short identifier + dash

```css
.adw-help {} /* AdWords */
.maia-note {} /* Maia */
```

### CSS Properties

**Shorthand Properties**
- Use shorthand properties wherever possible

```css
/* Not good */
padding-top: 0;
padding-right: 1em;
padding-bottom: 2em;
padding-left: 1em;

/* Good */
padding: 0 1em 2em;
```

**Units and Values**
- Omit units after "0" values
- Always include leading "0"s for decimals
- Use 3-character hex notation when possible
- Avoid `!important` declarations

```css
/* Good */
margin: 0;
font-size: 0.8em;
color: #ebc;
```

### Formatting Rules

**Declaration Order**
- Alphabetize declarations within each rule
- Ignore vendor prefixes when sorting

**Spacing and Indentation**
- Indent all block content
- Use semicolon after every declaration
- Single space after property colon
- Single space before opening brace
- Separate selectors and declarations with new lines
- Blank line between rules

```css
.video {
  background: #fff;
  border: 1px solid;
  color: black;
  margin-top: 1em;
}

.audio {
  display: block;
  width: 100%;
}
```

**Quotation Marks**
- Use single quotes for attribute selectors and property values
- No quotes for URI values

```css
/* Good */
@import url(https://example.com/css/main.css);
html {
  font-family: 'open sans', arial, sans-serif;
}
```

---

## JavaScript Standards

### Imports and Constants

**Import Structure**
- Imports before constant definitions
- Use specific imports, avoid wildcards
- Global constants in UPPER_CASE

```javascript
// Good
const express = require('express');
const { body, validationResult } = require('express-validator');

const DEFAULT_PAGE_SIZE = 20;
const MAX_FILE_SIZE = 10485760;

function someFunc() {
    // ...
}
```

### Variables

**Variable Declaration**
- Use camelCase naming
- Use `const` for immutable values
- Use `let` for block-scoped variables
- Avoid `var` unless function scoping needed
- Initialize with meaningful values

```javascript
// Good
async function processData() {
    let contactCount = 0;
    const queryResponse = await User.findAll();
    const isValid = true;
}
```

### Code Formatting

**Spacing and Indentation**
- Use 4-space indentation
- Space after commas
- Space between `)` and `{`
- Closing brace on its own line
- Group related code with blank lines

```javascript
// Good
function goodFunc() {
    let counter = 0;
    
    for (let i = 100; i >= 0; i--) {
        console.log(`${i} bottles of beer`);
    }
}
```

**Braces**
- Opening braces on same line as function/loop
- Closing braces on their own line
- Maintain consistent indentation levels

### Async/Await and Error Handling

**Use async/await over .then() chains**
- Always use try-catch blocks for error handling
- Provide meaningful error messages

```javascript
// Good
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
```

### Code Structure

**Fail Fast Principle**
- Input validation first
- Use early returns to avoid deep nesting
- Structure error handling in readable locations

```javascript
// Good
function processUserInput(input) {
    if (!input || typeof input !== 'string') {
        throw new Error('Input must be a non-empty string');
    }
    
    if (input.length < 3) {
        throw new Error('Input too short');
    }
    
    return input.toUpperCase().trim();
}
```

### Function Types

**Function Declarations vs Arrow Functions**
- Use function declarations for main functions
- Use arrow functions for callbacks and short inline functions
- Be consistent within the same file

```javascript
// Good
function mainFunction(data) {
    const processedData = data
        .filter(item => item.isValid)
        .map(item => ({ ...item, processed: true }))
        .sort((a, b) => a.name.localeCompare(b.name));
    
    return processedData;
}
```

### Destructuring

**Object and Array Destructuring**
- Use destructuring for multiple properties
- Use direct access for single properties
- Don't over-destructure

```javascript
// Good
function handleUserRequest(req, res) {
    const { username, email, password } = req.body;
    const userId = req.user.id; // Direct access for single property
    
    const newUser = { username, email, hashedPassword: hash(password) };
}
```

### Comments

**Comment Guidelines**
- Comment interesting or complex code
- Avoid commenting obvious operations
- Use `//` for single-line, `/* */` for multi-line
- Write self-documenting code where possible

```javascript
// Good
/* Function to calculate the factorial of a number */
function factorial(x) {
    /* Invalid value in case input doesn't make sense */
    let product = -1;
    
    /* Factorials are only defined for positive integers */
    if (x > 0) {
        product = 1;
        
        for (let i = 2; i <= x; i++) {
            product *= i;
        }
    }
    
    return product;
}
```