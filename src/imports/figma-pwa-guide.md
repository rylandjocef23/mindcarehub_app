Step 1: Set Up the Canvas (The Mobile Frame)
Since this is a PWA meant to be installed on a phone, we need to design mobile-first.

Create a free Figma account and open a new "Design File."

Press F on your keyboard to open the Frame tool.

On the right-side panel, select a standard phone size (e.g., Android Large or iPhone 14). This white rectangle is your first screen.

Rename this frame to "01 - Dashboard."

Step 2: Establish Your Design System
Before drawing shapes, set up your colors so you don't have to guess later.

Draw a few small circles outside your main frame.

Fill them with the calming color palette we discussed:

Primary: Soft Blue (#6495ED)

Background: Off-White/Light Gray (#F8FAFC)

Cards: Pure White (#FFFFFF)

Text: Dark Slate (#1E293B)

Select each circle, click the four-dot icon (Style) in the right panel, and click + to save them as reusable Color Styles.

Step 3: Build Reusable Components
Figma allows you to create a "Master" component. If you change the master, it updates everywhere. This is crucial for app design.

The Bottom Navigation: Draw a rectangle at the bottom of a frame. Add two icons (Home and Chat) and text. Select all of it, right-click, and choose Create Component (or Ctrl+Alt+K).

The Sync Button: Draw a rectangle with rounded corners (Corner Radius: 12). Add the text "Sync Smartwatch." Make this a component too.

Step 4: Design the Core Screens
Now, assemble the pieces for your MVP (Minimum Viable Product).

Screen 1: The Dashboard

Change the frame's background color to your saved #F8FAFC.

Draw white rectangles (#FFFFFF) with rounded corners (Radius: 20) to act as your "Cards."

Card 1 (IoT Data): Add large, bold text for the Heart Rate (e.g., "-- BPM") and place your "Sync Smartwatch" component below it.

Card 2 (Mood Log): Add three simple circles or buttons for the daily check-in (Awful, Okay, Great).

Place your Bottom Navigation component at the very bottom.

Screen 2: The AI Chat

Press F to create a second mobile frame next to the first one. Rename it "02 - AI Chat."

Add the Bottom Navigation to this screen as well, but highlight the "Chat" icon so the user knows where they are.

Draw a few chat bubbles (colored rectangles with text inside). Make the AI's bubbles soft blue and the student's bubbles light gray.

Add a text input field and a "Send" button at the bottom (just above the navigation bar).

Step 5: Wire Them Together (Prototyping)
This is where Figma outshines other tools. You can make it clickable.

Look at the top right of the Figma interface and click the Prototype tab.

Click on the "Chat" icon in the Bottom Navigation of your Dashboard screen. You will see a small blue circle with a plus sign appear on the edge.

Click and drag that plus sign to connect it to the "02 - AI Chat" frame.

Set the interaction details on the right panel to On Click -> Navigate To -> 02 - AI Chat.

Do the reverse: connect the "Home" icon on the Chat screen back to the Dashboard.

Click the Play button (Present) in the top right corner. You can now click through MindCare Hub as if it were a real app.

Step 6: Translate to PWA Code
Once the design is approved, Figma writes a lot of the code for you.

Select any element (like your styled Sync Smartwatch button).

Look at the right-hand panel and switch to Dev Mode (the toggle switch at the top right) or look at the Inspect tab.

Figma will output the exact CSS properties (background color, border radius, padding, font size).

You simply copy and paste that CSS directly into the <style> section of your index.html file in your Python project.