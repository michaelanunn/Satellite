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


## Features V. 1.2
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


#### 6/6: Quantified Self
- track food eaten every day. 
- track significant actions done every day. 
- track milestones like social media following change and new people milestones
- habit tracker for hours slept, mood, appearance etc.

## Inspiration

inspired by Bill Clinton's index cards, it is said he logged all people's names, contact details, backgrounds, and notes from conversations. He amassed 10,000 contacts since by the time of his presidential election. 


## Purpose of site
Keep track of the people you meet, habits, and projects.