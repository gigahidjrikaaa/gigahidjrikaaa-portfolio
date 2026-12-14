"use client";

import AdminShell from "@/components/admin/AdminShell";
import AdminSectionHeader from "@/components/admin/AdminSectionHeader";
import TestimonialsManagement from "@/components/admin/TestimonialsManagement";
import withAdminAuth from "@/hoc/withAdminAuth";

const TestimonialsAdminPage = () => {
  return (
    <AdminShell>
      <AdminSectionHeader
        title="Testimonials"
        description="Review and approve public testimonial submissions."
      />
      <div className="mt-8">
        <TestimonialsManagement />
      </div>
    </AdminShell>
  );
};

export default withAdminAuth(TestimonialsAdminPage);
