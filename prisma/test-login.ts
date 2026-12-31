import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function testLogin(username: string, password: string) {
  console.log(`\n🔍 Testing login with username: "${username}"`)
  
  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      email: true,
      username: true,
      name: true,
      role: true,
      password: true,
    },
  })

  console.log('User query result:', user ? '✅ Found' : '❌ Not found')
  
  if (!user) {
    console.log('❌ Login failed: User not found')
    return
  }

  console.log('User data:', {
    id: user.id,
    email: user.email,
    username: user.username,
    name: user.name,
    role: user.role,
    passwordLength: user.password.length,
  })

  const passwordsMatch = await bcrypt.compare(password, user.password)
  console.log(`Password match: ${passwordsMatch ? '✅ YES' : '❌ NO'}`)

  if (passwordsMatch) {
    console.log('✅ Login successful!')
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    }
  } else {
    console.log('❌ Login failed: Invalid password')
  }
}

async function main() {
  // Test the seeded default admin account.
  await testLogin('admin', 'Iamlabir159#')
  
  // Also test with lowercase
  await testLogin('admin', 'Iamlabir159#')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error('Error:', e)
    await prisma.$disconnect()
    process.exit(1)
  })
