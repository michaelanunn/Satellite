# Satellite 

personal relationship management website.




## Local Usage

#### Optional step : never downloaded node

On Mac: 

step 1: download node via bash
```sh 
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
```

step 2: verify download via zsh
```sh
command -v nvm
```
Verification: prints 'nvm'.

step 3: Install  LTS via zsh and set as default
```sh
nvm install --lts
```
```sh
nvm alias default 'lts/*'
```


step 4: verify that node is installed
```sh
node -v && npm -v

```

step 5: verify working directory
```sh
pwd
```
or cd <repository-name>
#### How to run the website locally

via bash, run:

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

# Changelog 

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/2.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]
Version 0.0.3 will have
- landing page version 3, right now it is AI bare bones
- 3D visualization of memories on the Imagery page
- Improvement on aesthetics for the rings on the economics page, improve aesthetics of stackable slime projects
- Track tangible cashflow / impact associated with projects on the economics page



## [0.0.2] - 2026-12-25
Added the new economics, Quantified self and Imagery tab

note, the economics page is not functional in this version, and it will be available in 0.0.3
### Added 

#### Landing page 0/7
- Version two of landing page, added snapshots of product filled with growtopia game characters and events
#### Home page 1/7
- added a + button that is an instant add thought person. Works by pressing the + button → search a name → add a thought. 

#### Projects page 3/7
- change the goals name to projects and the tab, and the slug too. 

- i want the changing of goals and emojis to change instantly without having to press save goals. 
- added a project management section, similar to devops ongoing projects
- middle section instead of sticky notes will be the project management
- and at the very bottom we will have the sticky note page (as existing)

#### World page 4/7
- I want a filter icon for the World page, I want to be able to hide certain relationship groups, and certain goals. the same icon that was present on the relationships page

- change symbol→I also want you to change paint terrain to just paint icon, same for rings but just use a different icon for it. But essentially leave it as a icon only.
- Eventually i want to be able to connect people to other people. I need to practice traversing between networks, i bet that is a fun game to play. I want the left mouse hold down to make them the center of the world, where there will be yellow lines that sprout out of this small circle, which are people that they know, these will be a secondary coi want to pull up a profile of everything.

#### Economics page 5/7

- Stacked 3D year rings, with a year slider on the right
- Click a month to select it; scroll to change the focus year; Shift-scroll to move month by month
- Manual income and expense entry, optionally tied to a project
Left rail lists project names from Goals, with no emojis
- Drag a project onto a month, then use the month chips to stretch it; overlapping projects stack as colored slime, and a month with only one project stays at floor level
- Left side should have projects, goals and people that are draggable onto rings
- Right side has addable stats with no panel background
- created supabase sql for future migration

#### Quantified Self page 6/7

- Purpose: maintaining image, reputation, appearance and personal branding to others in life and internet

- By: Tracking  healthy sleep, mood, health, <u>appearance,</u> a good friend, linkedin followers i have month over month, people met a month,

- Through: Keepiing accountability by logging a what i do consciously entry every day, building habits etc., quantifiable goals like certain actions every day eg sleep at 10 pm, wake up at 6 am, makeup everyday, logging everything you eat everyday, pages of books read a day. More for long term habits over short term spurts.


#### Imagery page 7/7
- replica of relationship page but meant for storing memories, grouped by category. 
- Purpose: to acheive goals and make future goals seem as attainable as past goals achieved. And as a reminder that you have achieved your goals before. Psychocybernetic-esque goal director.

### Fixed
- changed Goals tab to be called Projects
- added agents.md to git ignore
- erased roadmap.md
- fixed hidden card mechanism. the hidden view should hide the category of relationships, the name of the projects but not the names of the people involved. The description and notes of projects should also be hidden. 
- fixed the start date logging on projects page


## [0.0.1] - 2026-12-12 to 2026-12-24

Going from idea to initial MVP / prototype. Prototyping happened across multiple days, evolving from **Index Cards** into **Satellite** with rapid iteration, schema changes, and fixes between commits.

### Overview & Navigation
- Renamed app from **Index Cards** to **Satellite** 
- Four top navigation tabs: **Home | Relationships | Goals | World**.
- Private / Redacted view toggle (`useRedact()
- Streamlined navigation by removing **Queue**, 
- Added Vercel hosting 

### Added

#### Authentication, Backend & Migration
- Email/password sign-in and password reset flow.
- Migrated Google OAuth from Lovable-managed auth to direct Supabase Google OAuth
- Full Postgres schema across 8 ordered migrations 
#### Home
- Person of the day: randomly chosen daily contact
- Thought tracker for next conversation
- Inspiration: Bill Clinton logged people's names, contact details, backgrounds, and notes from conversations (amassing ~10,000 contacts that came useful for his presidential election.)
- Quotes section, started blank, below are 4 template quotes you may choose to add:


```text
i am only interested in playing long term games with long term people.
-Naval Ravikant

Integrity, Intelligence and Energy. But do not hire if they lack the first one.
- Warren buffets advice for finding a business partner

finding business partner → find the best possible → don’t go and marry the first person you see.
- Peter Thiel 

Nothing is more expensive than something free
- Japanese Proverb

```
#### Relationships
Added the relationships page
#### Projects
Added the Projects page
#### World
Added the World page


[0.0.1]: https://github.com/michealanunn/satellite/releases/tag/v0.0.1


## Features 0.0.2
Log-in with your google account

#### 1/6 : Home page
- Person of the day to reach out to
- Add custom quotes
- Add thoughts for future conversation

#### 2/6: Relationships
- Keep track of the people you know, organzied by dedicated circles.

#### 3/6: Projects
- Track long-term goals
- Track active projects 
- Sticky notes as reminders
- Project Management page


#### 4/6: World
- Let people you know interact with goals you have.
- Fun ring feature
- Draw on the terrain


#### 5/6: Economics
- Track life cash flow in congruence with projects and people
- See projects worked on every month of your life, acquire a more realistic view of time

#### 6/6: Quantified Self
- track food eaten every day. 
- track significant actions done every day. 
- track milestones like social media following change and new people milestones
- habit tracker for hours slept, mood, appearance etc.

## Inspiration

inspired by Bill Clinton's index cards, it is said he logged all people's names, contact details, backgrounds, and notes from conversations. He amassed 10,000 contacts since by the time of his presidential election. 


## Purpose of site
Keep track of the people you meet, habits, and projects.