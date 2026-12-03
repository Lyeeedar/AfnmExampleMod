---
layout: default
title: Project Setup
parent: Guides
nav_order: 1
description: 'Setting up your development environment for AFNM modding'
---

# Project Setup

## What We're Building

In this guide, you'll set up a complete modding environment that lets you:

- Write mod code with helpful auto-completion (IntelliSense)
- Automatically build and package your mod
- Build a ZIP you can copy into the game's `mods/` folder for testing

Think of this as setting up a workshop with all the right tools before you start crafting.

## Prerequisites & Installation

### What You Need

Before we begin, let's get the tools you'll need.

### 1. Node.js (JavaScript Runtime)

Node.js runs the tools that compile and package your mod. Install **Node.js 22 or newer**.

**Windows Installation:**

1. Go to [nodejs.org](https://nodejs.org/)
2. Click "Get Node.js"
3. Run the downloaded installer (.msi file)
4. Restart any open command prompts after installation

Run `node --version` to verify the installation. It should show v22.x or newer.

### 2. Code Editor (VS Code Recommended)

You can use any text editor, but VS Code provides auto-completion and error highlighting.

**Windows Installation:**

1. Go to [code.visualstudio.com](https://code.visualstudio.com/)
2. Download and run the installer
3. During setup, check "Add to PATH" and "Register Code as editor for supported file types"

### 3. Git (Version Control)

Git helps you manage code changes and download the mod template. For a graphical client, install [GitHub Desktop](https://desktop.github.com/).

## Getting the Mod Template

### Step 1: Choose Your Base Template

- [AFNM Example Mod](https://github.com/Lyeeedar/AfnmExampleMod) is the standard template used in this guide.
- [AFNM Agent Mod Template](https://github.com/lemon07r/AfnmAgentModTemplate) is a community-maintained Bun template with runtime validation and Workshop packaging.

### Step 2: Download the template

1. Click the green **Code** button.
2. Click **Open with GitHub Desktop** and clone the repository.

### Step 3: Open Your Project

Click **Open with VS Code** in GitHub Desktop. The project files appear in the VS Code sidebar.

### Step 4: Install Project Dependencies

In VS Code, open **View → Terminal** and run `npm install` from the project root. This installs the type definitions, compiler and packaging tools, as well as the UI dependencies. Check that a `node_modules/` directory appears and that VS Code shows IntelliSense in TypeScript files. Resolve engine or peer-dependency warnings before continuing.

### Keeping Dependencies Compatible

Match your `afnm-types` version to the game you use for testing. The package provides the types used by `npm run typecheck` and the `GAME_VERSION` constant that the template puts in its mod metadata. The current template pins `afnm-types` to `0.7.23` for AFNM 0.7.23.

For a mod targeting AFNM 0.7.23, install that exact release in your mod project and check your code against it.

```bash
npm install --save-dev --save-exact afnm-types@0.7.23
npm run typecheck
npm run build
```

Use the dependency ranges in the template's `package.json` for React, Material UI and the build tools. Commit both `package.json` and `package-lock.json` so collaborators can install the same dependency versions with `npm ci`. Then [install the ZIP and test your content](packaging-testing#installing-your-mod-for-testing).

## Personalizing Your Mod

### Step 5: Update Mod Information

Your mod needs a name, description, and author information. This appears in-game and on Steam Workshop.

**Open `package.json`** (in your project root) and find this section:

```json
{
  "name": "my-afnm-mod",
  "version": "0.0.1",
  "description": "A mod for AFNM",
  "author": {
    "name": "<your name>"
  }
}
```

**Update it to something like:**

```json
{
  "name": "mystic-tea-cultivation",
  "version": "1.0.0",
  "description": "Adds tea-based cultivation techniques and mystical tea gardens to explore",
  "author": {
    "name": "TeaMaster92"
  }
}
```

**Field Guidelines:**

- **name**: Lowercase, use hyphens instead of spaces (this becomes your mod's technical ID)
- **version**: Start with "1.0.0" for your first release
- **description**: 1-2 sentences explaining what your mod adds
- **author.name**: Your modding alias (avoid using your real name for privacy)

### Step 6: Test Your Setup

Let's verify everything is working correctly by building your mod:

**In VS Code terminal, run:**

```bash
# Check your code against the installed game types
npm run typecheck

# Build your mod package
npm run build
```

This command:

- Compiles your TypeScript code
- Bundles your assets
- Creates a packaged mod ready for the game
- Outputs a ZIP file in the `builds/` folder

**If you see errors:** Double-check that you installed Node.js correctly and ran `npm install` without errors.

**Success indicators:**

- No red error messages
- A new `builds/` folder appears
- Inside `builds/` you should see a ZIP file like `my-mod-1.0.0.zip`

## Understanding Your Project

### Project Structure Explained

Here's what each folder and file does in your mod project:

```
your-mod-project/
├── src/
│   ├── modContent/
│   │   └── index.ts              # ← Your mod code goes here
│   └── assets/                   # ← Images, sounds, etc.
├── builds/                       # ← Generated mod packages (appears after build)
├── docs/                         # ← This documentation site
├── package.json                  # ← Mod information and settings
├── tsconfig.json                 # ← TypeScript compiler settings
└── node_modules/                 # ← Downloaded dependencies (don't edit)
```

**Key files you'll work with:**

- **`src/modContent/index.ts`** - This is where you write your mod logic
- **`src/assets/`** - Put your images, sounds, and other files here
- **`package.json`** - Contains your mod's name, version, and description
- **`builds/`** - Contains packaged mod files ready for the game

**Files you can ignore:**

- **`node_modules/`** - Auto-generated, never edit these files
- **`tsconfig.json`** - Compiler settings, rarely needs changes
- **`docs/`** - The documentation website you're reading now

## Development Workflow

### Essential Commands

Here are the commands you'll use regularly while developing your mod:

```bash
# Install dependencies (run once after downloading template)
npm install

# Check TypeScript without generating files
npm run typecheck

# Build mod package for testing in-game
npm run build
```

**Important:** Unlike web development, you can't run mods directly with `npm run dev`. You must build your mod and install it in the game to test it.

**Typical workflow:**

1. Edit your mod files in VS Code
2. Run `npm run build` to package your mod
3. Copy the ZIP file from `builds/` to your game's `mods/` folder
4. Restart the game to test your changes
5. Repeat the cycle for iteration

### VS Code Setup Tips

**Recommended Extensions** (VS Code should auto-suggest these):

- **TypeScript and JavaScript Language Features** (built-in, should be enabled)
- **Prettier - Code formatter** (keeps your code neat)

**Useful VS Code features:**

- **Auto-completion:** Type `window.modAPI.` and VS Code shows available functions
- **Error highlighting:** Red squiggly lines show syntax errors
- **Integrated terminal:** View → Terminal to run commands without leaving VS Code

### Version Control (Optional but Recommended)

Git helps you track changes and backup your work. Basic workflow:

```bash
# Save your current work
 git add .
 git commit -m "Added my first tea item"

# Create a branch for new features
 git checkout -b feature/tea-garden-location

# Push to GitHub (if you forked the repo)
 git push origin main
```

**Or use GitHub Desktop** for a visual interface: [desktop.github.com](https://desktop.github.com/)

## Troubleshooting

### Common Setup Issues

**"npm: command not found"**

- Node.js wasn't installed correctly
- Solution: Reinstall Node.js, ensure "Add to PATH" is checked, restart VS Code

**"No TypeScript IntelliSense"**

- VS Code isn't recognizing TypeScript files
- Solution: Open a `.ts` file, then press Ctrl+Shift+P, type "TypeScript: Restart TS Server"

**Build errors about missing files**

- Dependencies weren't installed properly
- Solution: Delete `node_modules/` folder, run `npm install` again

**Permission errors on Windows**

- Windows blocking npm from writing files
- Solution: Run VS Code as Administrator, or use PowerShell instead of Command Prompt

## Next Steps

🎉 **Congratulations!** Your development environment is now set up and ready for modding.

**You now have:**

- ✅ A working mod project with auto-completion
- ✅ Build tools that package your mod automatically
- ✅ A development workflow for quick iteration

**Ready to create content?** Continue to: **[Mod Development Guide](mod-development)**
